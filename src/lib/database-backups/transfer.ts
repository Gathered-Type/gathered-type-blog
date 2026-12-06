import { Readable } from 'node:stream'
import { setTimeout as delay } from 'node:timers/promises'

import {
  backupHistoryTimeoutMs,
  backupVerificationTimeoutMs,
  type BackupDiagnostic,
} from './shared'

export class BackupError extends Error {
  constructor(code: BackupDiagnostic, detail?: string) {
    super(detail ? `${code}\n${detail}` : code)
  }
}

export function backupErrorMessage(error: unknown): string {
  if (error instanceof BackupError) return error.message
  if (error instanceof Error && error.name === 'TimeoutError') {
    return 'timeout'
  }
  return 'unavailableRun'
}

type Transfer = {
  key: string
  dump: (signal: AbortSignal) => { stdout: Readable; done: Promise<void> }
  upload: (stdout: Readable, signal: AbortSignal) => Promise<void>
  verify: (signal: AbortSignal) => Promise<number>
  cleanup: () => Promise<void>
}

export type TransferResult =
  | { status: 'succeeded'; sizeBytes: number }
  | { status: 'failed'; error: string; warning?: string }

export async function transferBackup(
  transfer: Transfer,
  deadline: AbortSignal,
  verificationBudget = () => AbortSignal.timeout(backupVerificationTimeoutMs),
): Promise<TransferResult> {
  const stop = new AbortController()
  const signal = AbortSignal.any([deadline, stop.signal])
  const pending: Promise<void>[] = []
  let uploadStarted = false
  try {
    signal.throwIfAborted()
    const dump = transfer.dump(signal)
    pending.push(dump.done)
    // S3 can upload parts while pg_dump runs, but can only commit once it
    // sees clean EOF. A failed or killed child closes stdout before exit.
    const body = Readable.from(
      (async function* () {
        yield* dump.stdout
        await dump.done
      })(),
      { objectMode: false },
    )
    uploadStarted = true
    pending.push(transfer.upload(body, signal))
    await Promise.all(pending)
  } catch (error) {
    // Stop the other half and let the requests settle before cleaning up an
    // upload that never reported completion.
    stop.abort()
    await Promise.allSettled(pending)
    const message = backupErrorMessage(deadline.aborted ? deadline.reason : error)
    return failedTransfer(message, uploadStarted ? transfer.cleanup : undefined)
  }

  // The upload committed. Only a verified empty object is eligible for cleanup.
  const verification = verificationBudget()
  for (const backoff of [0, 250, 500]) {
    try {
      verification.throwIfAborted()
      if (backoff) await delay(backoff, undefined, { signal: verification })
      const attempt = AbortSignal.any([verification, AbortSignal.timeout(5_000)])
      const sizeBytes = await transfer.verify(attempt)
      if (sizeBytes === 0) return failedTransfer('emptyObject', transfer.cleanup)
      if (Number.isFinite(sizeBytes) && sizeBytes > 0) return { status: 'succeeded', sizeBytes }
    } catch {
      if (verification.aborted) break
    }
  }
  return { status: 'failed', error: new BackupError('uploadUnverified', transfer.key).message }
}

async function failedTransfer(
  error: string,
  cleanup?: Transfer['cleanup'],
): Promise<TransferResult> {
  try {
    await cleanup?.()
  } catch {
    return { status: 'failed', error, warning: 'cleanupFailed' }
  }
  return { status: 'failed', error }
}

type HistoryUpdate = (TransferResult & { finishedAt: string }) | { warning: string }
type PersistHistory = (data: HistoryUpdate) => Promise<void>

async function recordHistory(persist: PersistHistory, data: HistoryUpdate) {
  const timer = new AbortController()
  try {
    // Payload's local API does not take an abort signal. Bound the wait and
    // require an acknowledged history write before pruning.
    await Promise.race([
      persist(data),
      delay(backupHistoryTimeoutMs, undefined, { signal: timer.signal, ref: false }).then(() => {
        throw new Error('Backup history write timed out.')
      }),
    ])
  } finally {
    timer.abort()
  }
}

export async function finalizeBackup(
  result: TransferResult,
  persist: PersistHistory,
  prune: () => Promise<void>,
) {
  // Prune only after the verified archive is recorded. A history write failure
  // must leave both that archive and the previous backups intact.
  await recordHistory(persist, { ...result, finishedAt: new Date().toISOString() })
  if (result.status === 'failed') return
  try {
    await prune()
  } catch {
    await recordHistory(persist, { warning: 'retentionFailed' })
  }
}
