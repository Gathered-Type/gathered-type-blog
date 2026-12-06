import { after } from 'next/server'
import type { Endpoint } from 'payload'

import { hasRole } from '../access/roles'
import { readBackupStorage } from '../lib/database-backups/logic'
import { getBackupStatus, requestBackup } from '../lib/database-backups/service'
import { isJobsRunAuthorized } from '../lib/jobsRunAuth'

function response(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

function hasJsonContentType(headers: Headers) {
  return headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() === 'application/json'
}

export const databaseBackupEndpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/database-backups/status',
    handler: async (req) => {
      if (!hasRole(req.user, ['admin'])) return response({ status: 'forbidden' }, 403)
      try {
        return response(await getBackupStatus(req.payload))
      } catch {
        return response({ status: 'unavailable' }, 503)
      }
    },
  },
  {
    method: 'post',
    path: '/database-backups/start',
    handler: async (req) => {
      if (!hasRole(req.user, ['admin'])) return response({ status: 'forbidden' }, 403)
      // Require a non-simple request for the cookie-authenticated action.
      if (!hasJsonContentType(req.headers)) {
        return response({ status: 'unsupported' }, 415)
      }
      const result = await requestBackup(req.payload, 'manual', after)
      const status = {
        started: 202,
        disabled: 409,
        notDue: 409,
        alreadyRunning: 409,
        unavailable: 503,
      }
      return response(result, status[result.status])
    },
  },
  {
    method: 'post',
    path: '/database-backups/schedule',
    handler: (req) => {
      if (!isJobsRunAuthorized(req)) return response({ status: 'forbidden' }, 403)
      if (!hasJsonContentType(req.headers)) {
        return response({ status: 'unsupported' }, 415)
      }
      if (readBackupStorage(process.env).status !== 'configured') {
        return response({ status: 'disabled' })
      }
      after(async () => {
        try {
          await requestBackup(req.payload, 'scheduled')
        } catch {
          req.payload.logger.warn('Could not run the scheduled database backup.')
        }
      })
      return response({ status: 'accepted' }, 202)
    },
  },
]
