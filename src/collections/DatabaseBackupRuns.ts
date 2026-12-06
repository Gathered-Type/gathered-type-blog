import type { CollectionConfig } from 'payload'

import { admins } from '../access/roles'

export const DatabaseBackupRuns: CollectionConfig = {
  slug: 'database-backup-runs',
  admin: { hidden: true },
  lockDocuments: false,
  access: {
    read: admins,
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  indexes: [{ fields: ['status', 'trigger', 'createdAt'] }],
  fields: [
    { name: 'status', type: 'select', options: ['running', 'succeeded', 'failed'], required: true },
    { name: 'trigger', type: 'select', options: ['manual', 'scheduled'], required: true },
    { name: 'finishedAt', type: 'date' },
    { name: 'sizeBytes', type: 'number' },
    { name: 'error', type: 'text' },
    { name: 'warning', type: 'text' },
  ],
}
