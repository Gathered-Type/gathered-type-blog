import type { BackupDiagnostic } from './shared'

export const backupMessages = {
  title: 'Database Backups',
  frequency: 'Frequency',
  retention: 'Backups to keep',
  retentionError: 'Enter a whole number from 1 to 365.',
  off: 'Off',
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  status: 'Backup status',
  configured: 'Storage is configured.',
  missing: 'Storage is not configured. Set these environment variables:',
  mediaBucket: 'Choose a dedicated private bucket for BACKUP_S3_BUCKET.',
  unavailable: 'Backup status is unavailable.',
  lastSuccess: 'Last successful backup',
  lastFailure: 'Last failed backup',
  nextDue: 'Next backup due',
  dueNow: 'Due now',
  none: '—',
  start: 'Back up now',
  starting: 'Starting backup…',
  startError: 'Could not start the backup.',
  alreadyRunning: 'A backup is already running.',
  running: 'Running',
  succeeded: 'Succeeded',
  failed: 'Failed',
  recent: 'Recent backups',
  noRuns: 'No backup runs yet.',
  startedAt: 'Started',
  trigger: 'Trigger',
  outcome: 'Result',
  size: 'Size',
  details: 'Details',
  manual: 'Manual',
  scheduled: 'Scheduled',
}

export const backupDiagnostics: Record<BackupDiagnostic, string> = {
  timeout: 'The backup exceeded its time limit.',
  interrupted: 'The backup did not finish before its time limit.',
  unavailableRun:
    'The backup could not finish. Check the PostgreSQL client and backup storage configuration.',
  missingClient: 'pg_dump is missing. Install the PostgreSQL client on the app host.',
  versionUnreadable: 'Could not read the pg_dump version.',
  versionUnknown: 'Could not identify the pg_dump major version.',
  clientOlder: 'pg_dump is older than the PostgreSQL server. Upgrade the PostgreSQL client.',
  dumpFailed: 'pg_dump failed.',
  uploadFailed: 'Could not upload the backup to storage.',
  verificationFailed: 'The uploaded backup could not be verified.',
  uploadUnverified: 'The backup was uploaded. Verification failed. The file was kept at',
  emptyObject: 'Backup storage returned an empty object.',
  cleanupFailed: 'Backup storage cleanup failed.',
  lockLost: 'The database lock connection was lost.',
  retentionFailed: 'The backup succeeded, but retention cleanup failed.',
  workerUnavailable: 'Could not start the backup worker.',
}

export function formatBackupDiagnostic(value: string, labels = backupDiagnostics): string {
  const [code] = value.split('\n', 1)
  if (!Object.hasOwn(labels, code)) return value
  const detail = value.slice(code.length + 1)
  return detail ? `${labels[code as BackupDiagnostic]} ${detail}` : labels[code as BackupDiagnostic]
}

export type BackupMessages = typeof backupMessages
