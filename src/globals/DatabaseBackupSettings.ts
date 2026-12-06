import type { GlobalConfig } from 'payload'

import { admins, hasRole } from '../access/roles'
import { backupLabel, getBackupMessages } from '../i18n/database-backups'
import {
  backupFrequencies,
  defaultBackupSettings,
  validBackupRetention,
} from '../lib/database-backups/shared'

export const DatabaseBackupSettings: GlobalConfig = {
  slug: 'database-backups',
  label: backupLabel('title'),
  lockDocuments: false,
  admin: {
    group: 'Settings',
    hidden: ({ user }) => !hasRole(user, ['admin']),
  },
  access: { read: admins, update: admins },
  fields: [
    {
      name: 'frequency',
      type: 'select',
      label: backupLabel('frequency'),
      required: true,
      defaultValue: defaultBackupSettings.frequency,
      options: backupFrequencies.map((value) => ({
        label: backupLabel(value),
        value,
      })),
    },
    {
      name: 'retention',
      type: 'number',
      label: backupLabel('retention'),
      required: true,
      defaultValue: defaultBackupSettings.retention,
      min: 1,
      max: 365,
      validate: (value: unknown, { req }: { req: { i18n: { language: string } } }) =>
        validBackupRetention(value) || getBackupMessages(req.i18n.language).retentionError,
    },
    {
      name: 'backupStatus',
      type: 'ui',
      admin: {
        components: { Field: '/components/admin/DatabaseBackupStatus#DatabaseBackupStatus' },
      },
    },
  ],
}
