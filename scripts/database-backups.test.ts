import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { mkdtemp, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import type { Payload, PayloadRequest } from 'payload'

import { formatBackupDiagnostic } from '../src/lib/database-backups/labels'
import { databaseBackupEndpoints } from '../src/endpoints/databaseBackups'
import {
  backupDueAt,
  backupKey,
  expiredBackupKeys,
  pgDumpIsCompatible,
  readBackupStorage,
} from '../src/lib/database-backups/logic'
import {
  checkPgDump,
  dumpEnvironment,
  safeDumpError,
  startPgDump,
} from '../src/lib/database-backups/postgres'
import { requestBackup } from '../src/lib/database-backups/service'
import { backupStorageVariables } from '../src/lib/database-backups/shared'
import { createBackupStorage } from '../src/lib/database-backups/storage'
import { BackupError, finalizeBackup, transferBackup } from '../src/lib/database-backups/transfer'

const storageEnv = {
  BACKUP_S3_ENDPOINT: 'http://127.0.0.1:55463',
  BACKUP_S3_BUCKET: 'backups-test',
  BACKUP_S3_ACCESS_KEY_ID: 'test-id',
  BACKUP_S3_SECRET_ACCESS_KEY: 'test-secret',
}

test('daily and weekly schedules count elapsed days, and off is never due', () => {
  const now = new Date('2040-02-01T04:00:00Z')
  const lastSuccess = now.toISOString()
  assert.equal(backupDueAt({ frequency: 'off', now }), null)
  assert.equal(
    backupDueAt({ frequency: 'daily', now, lastSuccess })?.toISOString(),
    '2040-02-02T04:00:00.000Z',
  )
  assert.equal(
    backupDueAt({ frequency: 'weekly', now, lastSuccess })?.toISOString(),
    '2040-02-08T04:00:00.000Z',
  )
  assert.equal(backupDueAt({ frequency: 'monthly', now })?.toISOString(), lastSuccess)
})

test('monthly schedules preserve UTC time and clamp to the last day of the next month', () => {
  const now = new Date()
  assert.equal(
    backupDueAt({
      frequency: 'monthly',
      now,
      lastSuccess: '2040-01-31T17:04:02.000Z',
    })?.toISOString(),
    '2040-02-29T17:04:02.000Z',
  )
  assert.equal(
    backupDueAt({
      frequency: 'monthly',
      now,
      lastSuccess: '2038-12-31T17:04:02.000Z',
    })?.toISOString(),
    '2039-01-31T17:04:02.000Z',
  )
})

test('a scheduled failure defers the next eligible check by at least six hours', () => {
  const lastScheduledFailure = '2038-12-05T10:00:00.000Z'
  const now = new Date('2038-12-05T15:59:59.000Z')
  assert.equal(
    backupDueAt({ frequency: 'daily', now, lastScheduledFailure })?.toISOString(),
    '2038-12-05T16:00:00.000Z',
  )
  assert.equal(
    backupDueAt({
      frequency: 'weekly',
      now,
      lastSuccess: '2038-12-04T10:00:00.000Z',
      lastScheduledFailure,
    })?.toISOString(),
    '2038-12-11T10:00:00.000Z',
  )
})

test('retention keeps the newest matching archives and ignores other keys', () => {
  const key = backupKey('app/archive', 'blog-db', new Date('2038-12-05T08:09:07.704-08:00'))
  assert.equal(key, 'app/archive/blog-db-20381205T160907Z.dump')
  const oldest = 'app/archive/blog-db-20381130T231407Z.dump'
  const middle = 'app/archive/blog-db-20381205T160807Z.dump'
  assert.deepEqual(
    expiredBackupKeys(
      [
        oldest,
        key,
        middle,
        'app/archive/blog-db-20380230T100000Z.dump',
        'app/archive/blog-db-latest.dump',
        'app/archive/subfolder/blog-db-20380101T000000Z.dump',
        'app/archive/other-db-20380101T000000Z.dump',
        'other/archive/blog-db-20380101T000000Z.dump',
        'app/archive/blog-db-20380101T000000Z.dump.partial',
      ],
      'app/archive',
      'blog-db',
      1,
    ),
    [middle, oldest],
  )
})

test('pg_dump must be the same PostgreSQL major or newer', () => {
  assert.equal(pgDumpIsCompatible('pg_dump (PostgreSQL) 18.1 (Debian)', 180002), true)
  assert.equal(pgDumpIsCompatible('pg_dump (PostgreSQL) 19.0', 180002), true)
  assert.equal(pgDumpIsCompatible('pg_dump (PostgreSQL) 17.9', 180002), false)
  assert.equal(pgDumpIsCompatible('pg_dump (PostgreSQL) 9.6.24', 180002), false)
  assert.equal(pgDumpIsCompatible('unknown', 180002), false)
})

test('storage requires all four dedicated variables and rejects the media bucket', () => {
  for (const name of backupStorageVariables) {
    assert.equal(
      readBackupStorage({ ...storageEnv, [name]: '   ', R2_BUCKET: 'uploads' }).status,
      'missing',
    )
  }
  assert.equal(readBackupStorage({ R2_BUCKET: 'uploads' }).status, 'missing')
  assert.equal(
    readBackupStorage({ ...storageEnv, R2_BUCKET: storageEnv.BACKUP_S3_BUCKET }).status,
    'mediaBucket',
  )
  const config = readBackupStorage({ ...storageEnv, BACKUP_S3_PREFIX: ' /app/archive/ ' })
  assert.equal(config.status, 'configured')
  if (config.status === 'configured') {
    assert.equal(config.prefix, 'app/archive')
    assert.equal(config.region, 'auto')
  }
})

test('pg_dump uses the resolved Unix socket and preserves explicitly selected TLS modes', () => {
  const connection = { host: '/var/run/postgresql', port: 5432, user: 'fixture', ssl: false }
  const socketUri = 'postgres://fixture@/db?host=/var/run/postgresql'
  assert.equal(URL.canParse(socketUri), false)
  const env = dumpEnvironment(connection, 'db', socketUri, 18)
  assert.equal(env.PGHOST, connection.host)
  assert.equal(env.PGDATABASE, 'db')
  assert.equal(env.PGSSLMODE, 'disable')

  for (const [requested, expected] of [
    ['require', 'require'],
    ['no-verify', 'require'],
    ['verify-ca', 'verify-ca'],
    ['verify-full', 'verify-full'],
  ]) {
    const uri = new URL('postgres://127.0.0.1/db')
    uri.searchParams.set('sslmode', requested)
    const tlsEnv = dumpEnvironment({ ...connection, ssl: true }, 'db', uri.href, 18)
    assert.equal(tlsEnv.PGSSLMODE, expected)
    if (expected === 'require') assert.notEqual(tlsEnv.PGSSLROOTCERT, 'system')
  }
})

test('a genuinely missing pg_dump is reported from both executable launches', async (t) => {
  const emptyPath = await mkdtemp(join(tmpdir(), 'pg-dump-missing-'))
  const originalPath = process.env.PATH
  process.env.PATH = emptyPath
  t.after(async () => {
    if (originalPath === undefined) delete process.env.PATH
    else process.env.PATH = originalPath
    await rmdir(emptyPath)
  })

  const signal = new AbortController().signal
  await assert.rejects(checkPgDump(180004, signal), { message: 'missingClient' })
  const dump = startPgDump({ ...process.env, PATH: emptyPath }, [], signal)
  await assert.rejects(dump.done, { message: 'missingClient' })
})

test('pg_dump diagnostics redact credentials and connection strings before truncation', () => {
  const secret = 'private+password'
  const database = new URL('postgresql://localhost/db')
  database.username = 'app'
  database.password = secret
  const stderr = `${database.href} password='secret two'
    ${secret} ${encodeURIComponent(secret)} access-key`
  const message = safeDumpError(stderr, [secret, 'secret two', 'access-key'])
  assert.match(message, /\[redacted URL\]/)
  assert.doesNotMatch(message, /localhost|private|secret two|access-key/)
})

function fakeTransfer() {
  const events: string[] = []
  const transfer: Parameters<typeof transferBackup>[0] = {
    key: 'db.dump',
    dump: () => ({ stdout: Readable.from(['dump']), done: Promise.resolve() }),
    upload: async (stdout) => {
      for await (const chunk of stdout) events.push(String(chunk))
    },
    verify: async () => {
      events.push('head')
      return 4
    },
    cleanup: async () => {
      events.push('cleanup')
    },
  }
  return { transfer, events }
}

function waitForAbort(signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal.aborted) resolve()
    else signal.addEventListener('abort', () => resolve(), { once: true })
  })
}

test('success requires a successful dump, upload and non-empty HeadObject', async () => {
  const { transfer, events } = fakeTransfer()
  assert.deepEqual(await transferBackup(transfer, new AbortController().signal), {
    status: 'succeeded',
    sizeBytes: 4,
  })
  assert.deepEqual(events, ['dump', 'head'])
})

test('a transient verification failure is retried and the backup is recorded as successful', async () => {
  const { transfer, events } = fakeTransfer()
  let attempts = 0
  transfer.verify = async () => {
    events.push('head')
    if (++attempts === 1) throw new Error('transient storage error')
    return 4
  }

  const result = await transferBackup(transfer, new AbortController().signal)
  await finalizeBackup(
    result,
    async (data) => {
      events.push('status' in data ? data.status : data.warning)
    },
    async () => {
      events.push('prune')
    },
  )
  assert.deepEqual(events, ['dump', 'head', 'head', 'succeeded', 'prune'])
})

test('a verification timeout records the kept archive and its key without cleanup', async (t) => {
  const { transfer, events } = fakeTransfer()
  const dumpDeadline = new AbortController()
  const verificationDeadline = new AbortController()
  const deadlineError = new DOMException('deadline', 'TimeoutError')
  // Keep the test's clock bounded even on an implementation that is still
  // incorrectly using the dump deadline for verification.
  const stop = setTimeout(() => dumpDeadline.abort(deadlineError), 100)
  t.after(() => clearTimeout(stop))
  transfer.verify = async (signal) => {
    events.push('head')
    queueMicrotask(() => verificationDeadline.abort(deadlineError))
    await waitForAbort(signal)
    signal.throwIfAborted()
    throw new Error('missing timeout')
  }
  const key = 'app/database-20381205T000000Z.dump'
  const result = await transferBackup(
    { ...transfer, key },
    dumpDeadline.signal,
    () => verificationDeadline.signal,
  )
  await finalizeBackup(
    result,
    async (data) => {
      assert.ok('status' in data && data.status === 'failed')
      assert.equal(
        data.error,
        `uploadUnverified
${key}`,
      )
      assert.match(
        formatBackupDiagnostic(data.error),
        /file was kept at app\/database-20381205T000000Z\.dump$/,
      )
      events.push('failed')
    },
    async () => {
      events.push('prune')
    },
  )
  assert.deepEqual(events, ['dump', 'head', 'failed'])
})

test('the dump deadline firing as upload completes leaves a fresh verification budget', async () => {
  const { transfer, events } = fakeTransfer()
  const dumpDeadline = new AbortController()
  const upload = transfer.upload
  transfer.upload = async (body, signal) => {
    await upload(body, signal)
    dumpDeadline.abort(new DOMException('deadline', 'TimeoutError'))
  }
  const verify = transfer.verify
  transfer.verify = async (signal) => {
    signal.throwIfAborted()
    return verify(signal)
  }
  assert.deepEqual(await transferBackup(transfer, dumpDeadline.signal), {
    status: 'succeeded',
    sizeBytes: 4,
  })
  assert.deepEqual(events, ['dump', 'head'])
})

test('a non-zero pg_dump exit aborts the upload and cleans up the key', async () => {
  const { transfer, events } = fakeTransfer()
  transfer.dump = () => ({
    stdout: Readable.from([]),
    done: Promise.reject(new BackupError('dumpFailed')),
  })
  transfer.upload = async (_stdout, signal) => {
    await waitForAbort(signal)
    events.push('upload aborted')
  }
  assert.deepEqual(await transferBackup(transfer, new AbortController().signal), {
    status: 'failed',
    error: 'dumpFailed',
  })
  assert.deepEqual(events, ['upload aborted', 'cleanup'])
})

test('stdout closing before a non-zero exit cannot commit an archive', async () => {
  const { transfer, events } = fakeTransfer()
  let rejectExit!: (reason: Error) => void
  const done = new Promise<void>((_, reject) => {
    rejectExit = reject
  })
  transfer.dump = () => ({ stdout: Readable.from([Buffer.from('partial')]), done })
  transfer.upload = async (body) => {
    for await (const chunk of body) {
      events.push(String(chunk))
      setImmediate(() => rejectExit(new BackupError('dumpFailed')))
    }
    events.push('committed')
  }
  assert.deepEqual(await transferBackup(transfer, new AbortController().signal), {
    status: 'failed',
    error: 'dumpFailed',
  })
  assert.deepEqual(events, ['partial', 'cleanup'])
})

test('a verified archive is recorded before retention and survives a failed history write', async () => {
  const { transfer, events } = fakeTransfer()
  const result = await transferBackup(transfer, new AbortController().signal)
  const prune = async () => {
    events.push('prune')
  }

  await assert.rejects(
    finalizeBackup(
      result,
      async () => {
        events.push('persist failed')
        throw new Error('history unavailable')
      },
      prune,
    ),
    /history unavailable/,
  )
  assert.deepEqual(events, ['dump', 'head', 'persist failed'])

  await finalizeBackup(
    result,
    async (data) => {
      assert.ok('status' in data && data.status === 'succeeded')
      events.push('persisted')
    },
    prune,
  )
  assert.deepEqual(events.slice(-2), ['persisted', 'prune'])
})

test('a late abort after positive verification does not clean up the archive', async () => {
  const { transfer, events } = fakeTransfer()
  const controller = new AbortController()
  transfer.verify = async () => {
    controller.abort()
    return 4
  }
  assert.deepEqual(await transferBackup(transfer, controller.signal), {
    status: 'succeeded',
    sizeBytes: 4,
  })
  assert.deepEqual(events, ['dump'])
})

test('storage cleanup preserves unverified uploads and conflicts, and removes failed or confirmed empty objects', async (t) => {
  let exists = false
  let mode: 'unverified' | 'failed' | 'conflict' | 'empty' = 'unverified'
  let owner: string | undefined
  const deletions: string[] = []
  const server = createServer((req, res) => {
    switch (req.method) {
      case 'HEAD':
        res.writeHead(
          exists ? 200 : 404,
          exists
            ? {
                'Content-Length': mode === 'empty' ? '0' : '4',
                ...(owner ? { 'x-amz-meta-backup-run': owner } : {}),
              }
            : {},
        )
        res.end()
        break
      case 'PUT':
        req.resume()
        req.on('end', () => {
          exists = true
          if (mode === 'empty') owner = String(req.headers['x-amz-meta-backup-run'])
          if (mode === 'conflict') {
            res.writeHead(412, { 'Content-Type': 'application/xml' })
            res.end('<Error><Code>PreconditionFailed</Code></Error>')
          } else if (mode === 'failed') {
            res.writeHead(400, { 'Content-Type': 'application/xml' })
            res.end('<Error><Code>InvalidRequest</Code></Error>')
          } else {
            res.writeHead(200)
            res.end()
          }
        })
        break
      case 'DELETE':
        deletions.push(mode)
        exists = false
        res.writeHead(204)
        res.end()
        break
      default:
        res.writeHead(500)
        res.end()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.closeAllConnections()
    return new Promise<void>((resolve) => server.close(() => resolve()))
  })
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const config = readBackupStorage({
    ...storageEnv,
    R2_BUCKET: 'uploads',
    BACKUP_S3_ENDPOINT: `http://127.0.0.1:${address.port}`,
  })
  assert.equal(config.status, 'configured')
  const signal = new AbortController().signal
  const dump = fakeTransfer().transfer.dump

  for (const [scenario, expected, kept] of [
    ['unverified', 'uploadUnverified\ndb.dump', true],
    ['failed', 'uploadFailed', false],
    ['empty', 'emptyObject', false],
    ['conflict', 'uploadFailed', true],
  ] as const) {
    mode = scenario
    exists = false
    owner = undefined
    const storage = createBackupStorage(config)
    try {
      const stream = await storage.stream('db.dump', signal)
      assert.ok(stream)
      const result = await transferBackup({ ...stream, dump }, signal)
      assert.equal(exists, kept, scenario)
      assert.deepEqual(result, { status: 'failed', error: expected })
    } finally {
      storage.destroy()
    }
  }
  assert.deepEqual(deletions, ['failed', 'empty'])

  const storage = createBackupStorage(config)
  try {
    assert.equal(await storage.stream('db.dump', signal), null)
  } finally {
    storage.destroy()
  }
})

test('an upload failure stops the dump and cleans up the key', async () => {
  const { transfer, events } = fakeTransfer()
  transfer.dump = (signal) => ({
    stdout: Readable.from([]),
    done: waitForAbort(signal).then(() => {
      events.push('dump killed')
    }),
  })
  transfer.upload = async () => {
    throw new BackupError('uploadFailed')
  }
  assert.deepEqual(await transferBackup(transfer, new AbortController().signal), {
    status: 'failed',
    error: 'uploadFailed',
  })
  assert.deepEqual(events, ['dump killed', 'cleanup'])
})

test('an empty object is a failed backup and gets cleaned up', async () => {
  const { transfer, events } = fakeTransfer()
  transfer.verify = async () => 0
  assert.deepEqual(await transferBackup(transfer, new AbortController().signal), {
    status: 'failed',
    error: 'emptyObject',
  })
  assert.deepEqual(events, ['dump', 'cleanup'])
})

test('timeout cancels both sides of the stream and leaves a cleanup warning if needed', async () => {
  const { transfer, events } = fakeTransfer()
  const deadline = new AbortController()
  transfer.dump = (signal) => ({
    stdout: Readable.from([]),
    done: waitForAbort(signal).then(() => {
      events.push('dump killed')
    }),
  })
  transfer.upload = async (_stdout, signal) => {
    await waitForAbort(signal)
    events.push('upload aborted')
    signal.throwIfAborted()
  }
  transfer.cleanup = async () => {
    throw new Error('sensitive storage details')
  }
  const result = transferBackup(transfer, deadline.signal)
  deadline.abort(new DOMException('deadline', 'TimeoutError'))
  assert.deepEqual(await result, { status: 'failed', error: 'timeout', warning: 'cleanupFailed' })
  assert.deepEqual(events, ['dump killed', 'upload aborted'])
})

test('requests are inert when unconfigured and return already running when the lock is held', async (t) => {
  const previous = Object.fromEntries(backupStorageVariables.map((key) => [key, process.env[key]]))
  const originalMedia = process.env.R2_BUCKET
  t.after(() => {
    for (const [key, value] of Object.entries({ ...previous, R2_BUCKET: originalMedia })) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
  for (const key of backupStorageVariables) delete process.env[key]
  assert.deepEqual(await requestBackup({} as Payload, 'scheduled'), { status: 'disabled' })

  Object.assign(process.env, storageEnv)
  delete process.env.R2_BUCKET
  const calls: string[] = []
  const client = {
    on: () => undefined,
    removeListener: () => undefined,
    query: async ({ text }: { text: string }) => {
      calls.push(text)
      return { rows: [{ locked: false }] }
    },
    release: () => {
      calls.push('release')
    },
  }
  const payload = { db: { pool: { connect: async () => client } } } as unknown as Payload
  assert.deepEqual(await requestBackup(payload, 'manual'), { status: 'alreadyRunning' })
  assert.deepEqual(calls, ['SELECT pg_try_advisory_lock($1, $2) AS locked', 'release'])
})

test('anonymous callers and editors cannot read status or start a manual backup', async () => {
  for (const endpoint of databaseBackupEndpoints.filter(
    ({ path }) => !path.endsWith('/schedule'),
  )) {
    for (const user of [null, { role: 'editor' }]) {
      const response = await endpoint.handler({ user } as PayloadRequest)
      assert.equal(response.status, 403)
    }
  }
})

test('the schedule requires admin access or the jobs bearer token and accepts a JSON charset', async (t) => {
  const original = process.env.PAYLOAD_JOBS_RUN_TOKEN
  const originalBucket = process.env.BACKUP_S3_BUCKET
  process.env.PAYLOAD_JOBS_RUN_TOKEN = 'jobs-token-fixture'
  delete process.env.BACKUP_S3_BUCKET
  t.after(() => {
    if (original === undefined) delete process.env.PAYLOAD_JOBS_RUN_TOKEN
    else process.env.PAYLOAD_JOBS_RUN_TOKEN = original
    if (originalBucket === undefined) delete process.env.BACKUP_S3_BUCKET
    else process.env.BACKUP_S3_BUCKET = originalBucket
  })
  const endpoint = databaseBackupEndpoints.find(({ path }) => path.endsWith('/schedule'))
  assert.ok(endpoint)
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8' })
  for (const user of [null, { role: 'editor' }, { role: 'author' }]) {
    assert.equal((await endpoint.handler({ user, headers } as PayloadRequest)).status, 403)
  }
  headers.set('authorization', 'Bearer wrong-token')
  assert.equal((await endpoint.handler({ user: null, headers } as PayloadRequest)).status, 403)
  headers.set('authorization', 'Bearer jobs-token-fixture')
  const accepted = await endpoint.handler({ user: null, headers } as PayloadRequest)
  assert.equal(accepted.status, 200)
  assert.deepEqual(await accepted.json(), { status: 'disabled' })
  for (const other of databaseBackupEndpoints.filter((route) => route !== endpoint)) {
    assert.equal((await other.handler({ user: null, headers } as PayloadRequest)).status, 403)
  }
})
