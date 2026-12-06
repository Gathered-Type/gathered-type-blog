import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'

import { pgDumpIsCompatible, pgDumpMajor } from './logic'
import { BackupError } from './transfer'

const exec = promisify(execFile)
const clientEnvironment = () => ({
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  NODE_ENV: process.env.NODE_ENV,
  LC_ALL: 'C',
})

export async function checkPgDump(serverVersion: number, signal: AbortSignal) {
  let output: string
  try {
    const { stdout } = await exec('pg_dump', ['--version'], {
      env: clientEnvironment(),
      signal,
      timeout: 10_000,
      maxBuffer: 4096,
      killSignal: 'SIGKILL',
    })
    output = stdout
  } catch (error) {
    signal.throwIfAborted()
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new BackupError('missingClient')
    }
    throw new BackupError('versionUnreadable')
  }
  const major = pgDumpMajor(output)
  if (!major) throw new BackupError('versionUnknown')
  if (!pgDumpIsCompatible(output, serverVersion)) {
    throw new BackupError(
      'clientOlder',
      `(pg_dump ${major} / PostgreSQL ${Math.floor(serverVersion / 10_000)})`,
    )
  }
  return major
}

// Use the connected node-postgres client's resolved host, port and credentials.
// TLS material is supplied as file paths in DATABASE_URI or standard libpq settings.
export type DumpConnection = {
  host: string
  port: number
  user?: string
  password?: string
  ssl: boolean | { rejectUnauthorized?: boolean; checkServerIdentity?: unknown }
}

export function dumpEnvironment(
  connection: DumpConnection,
  database: string,
  connectionString: string | undefined,
  major: number,
): NodeJS.ProcessEnv {
  // node-postgres accepts socket URLs with an empty URI host. The standard
  // URL parser rejects those, but the connected client has resolved the socket.
  const params =
    connectionString && URL.canParse(connectionString)
      ? new URL(connectionString).searchParams
      : null
  const tls = connection.ssl
  const requestedMode = params?.get('sslmode') ?? process.env.PGSSLMODE
  let sslmode = 'disable'
  if (tls) {
    if (requestedMode === 'verify-full' || requestedMode === 'verify-ca') {
      sslmode = requestedMode
    } else if (
      requestedMode === 'require' ||
      requestedMode === 'no-verify' ||
      (typeof tls === 'object' && tls.rejectUnauthorized === false)
    ) {
      sslmode = 'require'
    } else {
      sslmode = typeof tls === 'object' && tls.checkServerIdentity ? 'verify-ca' : 'verify-full'
    }
  }
  const rootCert = params?.get('sslrootcert') || process.env.PGSSLROOTCERT
  const defaultRoot = process.env.NODE_EXTRA_CA_CERTS || (major >= 16 ? 'system' : undefined)
  return {
    ...clientEnvironment(),
    PGHOST: connection.host.replace(/^\[(.*)\]$/, '$1'),
    PGPORT: String(connection.port),
    PGUSER: connection.user,
    PGPASSWORD: connection.password,
    PGDATABASE: database,
    PGAPPNAME: 'database-backup',
    PGCONNECT_TIMEOUT: '10',
    PGSSLMODE: sslmode,
    PGSSLROOTCERT:
      sslmode === 'verify-full'
        ? rootCert || defaultRoot
        : rootCert === 'system' || requestedMode === 'no-verify'
          ? undefined
          : rootCert,
    PGSSLCERT: params?.get('sslcert') || process.env.PGSSLCERT,
    PGSSLKEY: params?.get('sslkey') || process.env.PGSSLKEY,
    PGSSLNEGOTIATION: major >= 17 ? params?.get('sslnegotiation') || undefined : undefined,
  }
}

export function safeDumpError(stderr: string, secrets: readonly (string | undefined)[]): string {
  const variants = new Set<string>()
  for (const secret of secrets) {
    if (!secret) continue
    variants.add(secret)
    variants.add(encodeURIComponent(secret))
  }
  let safe = stderr.replace(/\b[a-z][a-z\d+.-]*:\/\/[^\s"'<>]+/gi, '[redacted URL]')
  safe = safe.replace(/\b(?:ssl)?password\s*=\s*(?:'[^']*'|[^\s]+)/gi, 'password=[redacted]')
  for (const secret of [...variants].sort((a, b) => b.length - a.length)) {
    safe = safe.split(secret).join('[redacted]')
  }
  return safe.replace(/\s+/g, ' ').trim().slice(-400)
}

export function startPgDump(
  env: NodeJS.ProcessEnv,
  secrets: readonly (string | undefined)[],
  signal: AbortSignal,
) {
  const child = spawn(
    'pg_dump',
    ['--format=custom', '--no-owner', '--no-privileges', '--no-password'],
    {
      env,
      shell: false,
      signal,
      killSignal: 'SIGKILL',
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )
  let stderr = ''
  let spawnError: NodeJS.ErrnoException | undefined
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (chunk: string) => {
    stderr += chunk
    if (stderr.length > 8192) {
      // Drop a clipped line so a truncated credential cannot reach the UI.
      const newline = stderr.indexOf('\n', stderr.length - 8192)
      stderr = newline === -1 ? '' : stderr.slice(newline + 1)
    }
  })
  child.on('error', (error: NodeJS.ErrnoException) => {
    spawnError = error
  })
  const done = new Promise<void>((resolve, reject) => {
    child.once('close', (code) => {
      if (code === 0 && !spawnError) {
        resolve()
        return
      }
      if (spawnError?.code === 'ENOENT') {
        reject(new BackupError('missingClient'))
        return
      }
      const detail = safeDumpError(stderr, secrets)
      reject(new BackupError('dumpFailed', detail))
    })
  })
  return { stdout: child.stdout, done }
}
