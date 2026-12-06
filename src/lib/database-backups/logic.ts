import { defaultBackupPrefix } from '../database-backup-prefix'
import { backupStorageVariables, type BackupFrequency } from './shared'

const dayMs = 24 * 60 * 60 * 1000

export function readBackupStorage(env: Partial<NodeJS.ProcessEnv>) {
  const [endpoint, bucket, accessKeyId, secretAccessKey] = backupStorageVariables.map((name) =>
    env[name]?.trim(),
  )
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    return { status: 'missing' } as const
  }
  if (bucket === env.R2_BUCKET?.trim()) return { status: 'mediaBucket' } as const
  return {
    status: 'configured',
    endpoint,
    bucket,
    credentials: { accessKeyId, secretAccessKey },
    region: env.BACKUP_S3_REGION?.trim() || 'auto',
    prefix: env.BACKUP_S3_PREFIX?.trim().replace(/^\/+|\/+$/g, '') || defaultBackupPrefix,
  } as const
}

export type BackupStorage = Extract<ReturnType<typeof readBackupStorage>, { status: 'configured' }>

function nextCalendarMonth(from: Date): number {
  const date = new Date(from)
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + 1)
  const lastDay = new Date(date)
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0)
  date.setUTCDate(Math.min(from.getUTCDate(), lastDay.getUTCDate()))
  return date.getTime()
}

export function backupDueAt({
  frequency,
  lastSuccess,
  lastScheduledFailure,
  now,
}: {
  frequency: BackupFrequency
  lastSuccess?: string | null
  lastScheduledFailure?: string | null
  now: Date
}): Date | null {
  if (frequency === 'off') return null

  let due = now.getTime()
  if (lastSuccess) {
    const success = new Date(lastSuccess)
    due =
      frequency === 'monthly'
        ? nextCalendarMonth(success)
        : success.getTime() + (frequency === 'weekly' ? 7 : 1) * dayMs
  }
  if (lastScheduledFailure) {
    due = Math.max(due, Date.parse(lastScheduledFailure) + 6 * 60 * 60 * 1000)
  }
  return new Date(due)
}

export function backupKey(prefix: string, database: string, date: Date): string {
  return `${prefix}/${database}-${date.toISOString().slice(0, 19).replace(/[:-]/g, '')}Z.dump`
}

export function expiredBackupKeys(
  keys: string[],
  prefix: string,
  database: string,
  retention: number,
): string[] {
  const stem = `${prefix}/${database}-`
  return keys
    .filter((key) => {
      if (!key.startsWith(stem)) return false
      const stamp = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z\.dump$/.exec(
        key.slice(stem.length),
      )
      if (!stamp) return false
      const [, year, month, day, hour, minute, second] = stamp
      const date = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}Z`)
      return Number.isFinite(date.getTime()) && backupKey(prefix, database, date) === key
    })
    .sort()
    .reverse()
    .slice(retention)
}

export function pgDumpMajor(output: string): number | null {
  const match = /^pg_dump \(PostgreSQL\) (\d+)/.exec(output.trim())
  return match ? Number(match[1]) : null
}

export function pgDumpIsCompatible(output: string, serverVersion: number): boolean {
  return (pgDumpMajor(output) ?? 0) >= Math.floor(serverVersion / 10_000)
}
