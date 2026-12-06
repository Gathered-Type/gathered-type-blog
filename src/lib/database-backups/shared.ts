export const backupFrequencies = ['off', 'daily', 'weekly', 'monthly'] as const
export type BackupFrequency = (typeof backupFrequencies)[number]
export type BackupTrigger = 'manual' | 'scheduled'
export type BackupRunStatus = 'running' | 'succeeded' | 'failed'

export const defaultBackupSettings = { frequency: 'monthly', retention: 12 } as const
export function validBackupRetention(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 365
}

export const backupTimeoutMs = 60 * 60 * 1000
export const backupVerificationTimeoutMs = 20_000
export const backupHistoryTimeoutMs = 15_000
export const backupStorageVariables = [
  'BACKUP_S3_ENDPOINT',
  'BACKUP_S3_BUCKET',
  'BACKUP_S3_ACCESS_KEY_ID',
  'BACKUP_S3_SECRET_ACCESS_KEY',
] as const

export type BackupRunSummary = {
  id: number
  startedAt: string
  finishedAt: string | null
  status: BackupRunStatus
  trigger: BackupTrigger
  sizeBytes: number | null
  error: string | null
  warning: string | null
}

export type BackupStatus = {
  storage: 'configured' | 'missing' | 'mediaBucket'
  nextDueAt: string | null
  lastSuccess: BackupRunSummary | null
  lastFailure: BackupRunSummary | null
  recent: BackupRunSummary[]
}

export type BackupDiagnostic =
  | 'timeout'
  | 'interrupted'
  | 'unavailableRun'
  | 'missingClient'
  | 'versionUnreadable'
  | 'versionUnknown'
  | 'clientOlder'
  | 'dumpFailed'
  | 'uploadFailed'
  | 'verificationFailed'
  | 'uploadUnverified'
  | 'emptyObject'
  | 'cleanupFailed'
  | 'lockLost'
  | 'retentionFailed'
  | 'workerUnavailable'
