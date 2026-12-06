import type { PostgresAdapter } from '@payloadcms/db-postgres'
import { setTimeout as delay } from 'node:timers/promises'
import type { Payload, Where } from 'payload'

import type { DatabaseBackupRun } from '../../payload-types'
import { backupDueAt, backupKey, readBackupStorage, type BackupStorage } from './logic'
import { checkPgDump, dumpEnvironment, startPgDump, type DumpConnection } from './postgres'
import {
  backupHistoryTimeoutMs,
  backupTimeoutMs,
  backupVerificationTimeoutMs,
  defaultBackupSettings,
  validBackupRetention,
  type BackupRunSummary,
  type BackupStatus,
  type BackupTrigger,
} from './shared'
import { createBackupStorage } from './storage'
import {
  BackupError,
  backupErrorMessage,
  finalizeBackup,
  transferBackup,
  type TransferResult,
} from './transfer'

// Session-level lock, shared by the scheduler and manual requests in every app instance.
const lockKey = [0x5041594c, 0x4241434b]
const recentCount = 10
const runHistoryTimeoutMs = backupTimeoutMs + backupVerificationTimeoutMs + backupHistoryTimeoutMs
const retentionTimeoutMs = 60_000

const connectBackupLease = (pool: PostgresAdapter['pool']) => pool.connect()
type BackupLease = Awaited<ReturnType<typeof connectBackupLease>>
type BackupRequestResult =
  | { status: 'started'; id: number }
  | { status: 'disabled' | 'notDue' | 'alreadyRunning' | 'unavailable' }

async function getSettings(payload: Payload) {
  const settings = await payload.findGlobal({
    slug: 'database-backups',
    depth: 0,
    overrideAccess: true,
  })
  return {
    frequency: settings.frequency ?? defaultBackupSettings.frequency,
    retention: validBackupRetention(settings.retention)
      ? settings.retention
      : defaultBackupSettings.retention,
  }
}

async function findRuns(payload: Payload, where: Where, limit: number) {
  const result = await payload.find({
    collection: 'database-backup-runs',
    depth: 0,
    limit,
    pagination: false,
    overrideAccess: true,
    sort: '-createdAt',
    where,
  })
  return result.docs
}

const successWhere: Where = { status: { equals: 'succeeded' } }

function failureWhere(now: Date): Where {
  return {
    or: [
      { status: { equals: 'failed' } },
      {
        status: { equals: 'running' },
        createdAt: { less_than_equal: new Date(now.getTime() - runHistoryTimeoutMs).toISOString() },
      },
    ],
  }
}

function summarize(run: DatabaseBackupRun | undefined, now: Date): BackupRunSummary | null {
  if (!run) return null
  const timeout = Date.parse(run.createdAt) + runHistoryTimeoutMs
  const stale = run.status === 'running' && timeout <= now.getTime()
  return {
    id: run.id,
    startedAt: run.createdAt,
    finishedAt: stale ? new Date(timeout).toISOString() : (run.finishedAt ?? null),
    status: stale ? 'failed' : run.status,
    trigger: run.trigger,
    sizeBytes: run.sizeBytes ?? null,
    error: stale ? 'interrupted' : (run.error ?? null),
    warning: run.warning ?? null,
  }
}

function lastScheduledFailure(payload: Payload, now: Date) {
  return findRuns(
    payload,
    {
      and: [failureWhere(now), { trigger: { equals: 'scheduled' } }],
    },
    1,
  )
}

export async function getBackupStatus(payload: Payload): Promise<BackupStatus> {
  const now = new Date()
  const storage = readBackupStorage(process.env).status
  const [settings, [success], [failure], [scheduledFailure], recent] = await Promise.all([
    getSettings(payload),
    findRuns(payload, successWhere, 1),
    findRuns(payload, failureWhere(now), 1),
    lastScheduledFailure(payload, now),
    findRuns(payload, {}, recentCount),
  ])

  return {
    storage,
    nextDueAt:
      storage === 'configured'
        ? (backupDueAt({
            frequency: settings.frequency,
            lastSuccess: success?.finishedAt,
            lastScheduledFailure: summarize(scheduledFailure, now)?.finishedAt,
            now,
          })?.toISOString() ?? null)
        : null,
    lastSuccess: summarize(success, now),
    lastFailure: summarize(failure, now),
    recent: recent.map((run) => summarize(run, now)!),
  }
}

async function executeBackup(
  lease: BackupLease,
  connectionString: string | undefined,
  config: BackupStorage,
  retention: number,
  signal: AbortSignal,
  lockSignal: AbortSignal,
  persist: Parameters<typeof finalizeBackup>[1],
) {
  let storage: ReturnType<typeof createBackupStorage> | undefined
  let result: TransferResult
  let prune = async () => {}
  try {
    const serverQuery = {
      text: "SELECT current_database() AS database, current_setting('server_version_num')::integer AS version",
      query_timeout: 10_000,
    }
    const {
      rows: [server],
    } = await lease.query<{ database: string; version: number }>(serverQuery)
    const major = await checkPgDump(server.version, signal)
    const env = dumpEnvironment(
      lease as BackupLease & DumpConnection,
      server.database,
      connectionString,
      major,
    )
    const bucket = createBackupStorage(config)
    storage = bucket

    let time = new Date()
    let key = backupKey(config.prefix, server.database, time)
    let stream = await bucket.stream(key, signal)
    while (!stream) {
      // Keys have second precision. Check the next candidate as well before
      // allowing an upload to claim it and clean up on failure.
      await delay(
        Math.max(1, time.getTime() + 1000 - time.getUTCMilliseconds() - Date.now()),
        undefined,
        { signal },
      )
      time = new Date()
      key = backupKey(config.prefix, server.database, time)
      stream = await bucket.stream(key, signal)
    }
    result = await transferBackup(
      {
        ...stream,
        dump: (dumpSignal) =>
          startPgDump(
            env,
            [env.PGPASSWORD, config.credentials.accessKeyId, config.credentials.secretAccessKey],
            dumpSignal,
          ),
      },
      signal,
    )
    prune = () =>
      bucket.prune(
        server.database,
        retention,
        key,
        AbortSignal.any([lockSignal, AbortSignal.timeout(retentionTimeoutMs)]),
      )
  } catch (error) {
    result = { status: 'failed', error: backupErrorMessage(signal.aborted ? signal.reason : error) }
  }

  try {
    await finalizeBackup(result, persist, prune)
  } finally {
    storage?.destroy()
  }
}

function startLockHeartbeat(connection: BackupLease, onLost: () => void) {
  const heartbeatQuery = { text: 'SELECT 1', query_timeout: 5000 }
  let stopped = false
  let pending: Promise<void> | undefined
  let timer: ReturnType<typeof setTimeout>

  function schedule() {
    timer = setTimeout(() => {
      pending = connection.query(heartbeatQuery).then(() => {
        if (!stopped) schedule()
      }, onLost)
    }, 15_000)
    timer.unref()
  }

  schedule()
  return async () => {
    stopped = true
    clearTimeout(timer)
    await pending
  }
}

export async function requestBackup(
  payload: Payload,
  trigger: BackupTrigger,
  defer?: (run: () => Promise<void>) => void,
): Promise<BackupRequestResult> {
  const config = readBackupStorage(process.env)
  if (config.status !== 'configured') return { status: 'disabled' }
  const storageConfig = config

  const { pool } = payload.db as unknown as PostgresAdapter
  const lockLost = new AbortController()
  const onError = () => lockLost.abort(new BackupError('lockLost'))
  let lease: BackupLease | undefined
  let locked = false
  let handedOff = false
  let stopHeartbeat: (() => Promise<void>) | undefined
  async function release() {
    if (!lease) return
    try {
      await stopHeartbeat?.()
      if (locked && !lockLost.signal.aborted) {
        const unlockQuery = {
          text: 'SELECT pg_advisory_unlock($1, $2)',
          values: lockKey,
          query_timeout: 5000,
        }
        await lease.query(unlockQuery)
      }
    } catch {
      onError()
    } finally {
      lease.removeListener('error', onError)
      // Destroy an uncertain session so it cannot return to the pool holding the lock.
      lease.release(lockLost.signal.aborted)
    }
  }

  try {
    const connection = await connectBackupLease(pool)
    lease = connection
    connection.on('error', onError)
    try {
      const lockQuery = {
        text: 'SELECT pg_try_advisory_lock($1, $2) AS locked',
        values: lockKey,
        query_timeout: 5000,
      }
      const {
        rows: [lock],
      } = await connection.query<{ locked: boolean }>(lockQuery)
      locked = lock.locked
    } catch (error) {
      onError()
      throw error
    }
    if (!locked) return { status: 'alreadyRunning' }
    stopHeartbeat = startLockHeartbeat(connection, onError)

    const settings = await getSettings(payload)
    if (trigger === 'scheduled') {
      if (settings.frequency === 'off') return { status: 'notDue' }

      const now = new Date()
      const [[success], [failure]] = await Promise.all([
        findRuns(payload, successWhere, 1),
        lastScheduledFailure(payload, now),
      ])
      const due = backupDueAt({
        frequency: settings.frequency,
        lastSuccess: success?.finishedAt,
        lastScheduledFailure: summarize(failure, now)?.finishedAt,
        now,
      })
      if (!due || due > now) return { status: 'notDue' }
    }

    lockLost.signal.throwIfAborted()
    const record = await payload.create({
      collection: 'database-backup-runs',
      overrideAccess: true,
      data: { status: 'running', trigger },
    })
    const remaining = Math.max(1, Date.parse(record.createdAt) + backupTimeoutMs - Date.now())
    const signal = AbortSignal.any([lockLost.signal, AbortSignal.timeout(remaining)])

    async function run() {
      try {
        await executeBackup(
          connection,
          pool.options.connectionString,
          storageConfig,
          settings.retention,
          signal,
          lockLost.signal,
          async (data) => {
            await payload.update({
              collection: 'database-backup-runs',
              id: record.id,
              data,
              overrideAccess: true,
            })
          },
        )
      } catch {
        payload.logger.warn('Could not save the database backup result.')
      } finally {
        await release()
      }
    }

    if (defer) {
      try {
        defer(run)
        handedOff = true
      } catch {
        await payload.update({
          collection: 'database-backup-runs',
          id: record.id,
          overrideAccess: true,
          data: {
            status: 'failed',
            finishedAt: new Date().toISOString(),
            error: 'workerUnavailable',
          },
        })
        return { status: 'unavailable' }
      }
    } else {
      handedOff = true
      await run()
    }
    return { status: 'started', id: record.id }
  } catch {
    payload.logger.warn('Could not prepare a database backup.')
    return { status: 'unavailable' }
  } finally {
    if (!handedOff) await release()
  }
}
