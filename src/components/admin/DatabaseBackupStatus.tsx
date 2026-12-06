'use client'

import { Button, useConfig, useTranslation } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { formatBackupDiagnostic } from '../../lib/database-backups/labels'
import { getBackupMessages } from '../../i18n/database-backups'
import { backupStorageVariables, type BackupStatus } from '../../lib/database-backups/shared'

export function DatabaseBackupStatus() {
  const {
    config: {
      routes: { api },
    },
  } = useConfig()
  const { i18n } = useTranslation()
  const messages = getBackupMessages(i18n.language)
  const diagnostic = (value: string) => formatBackupDiagnostic(value, messages)
  const url = `${api}/database-backups`
  const [data, setData] = useState<BackupStatus | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [revision, setRevision] = useState(0)
  const [requestedRun, setRequestedRun] = useState<number | null>(null)
  const [notice, setNotice] = useState<'startError' | 'alreadyRunning' | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>

    async function refresh() {
      let interval = 15_000
      try {
        const res = await fetch(`${url}/status`, { signal: controller.signal, cache: 'no-store' })
        if (!res.ok) throw new Error()
        const status: BackupStatus = await res.json()
        if (controller.signal.aborted) return
        setData(status)
        setUnavailable(false)
        if (status.recent.some((run) => run.status === 'running')) interval = 3_000
      } catch {
        if (!controller.signal.aborted) setUnavailable(true)
      }
      if (!controller.signal.aborted) timer = setTimeout(refresh, interval)
    }

    void refresh()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [url, revision])

  async function startBackup() {
    setSubmitting(true)
    setNotice(null)
    setRequestedRun(null)
    try {
      const res = await fetch(`${url}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      const result = await res.json()
      if (res.ok && result.status === 'started') setRequestedRun(result.id)
      else setNotice(result.status === 'alreadyRunning' ? 'alreadyRunning' : 'startError')
    } catch {
      setNotice('startError')
    } finally {
      setSubmitting(false)
      setRevision((previous) => previous + 1)
    }
  }

  const dateFormatter = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  const sizeFormatter = new Intl.NumberFormat(i18n.language, { style: 'unit', unit: 'byte' })
  const formatDate = (date: string) => dateFormatter.format(new Date(date))
  const formatSize = (bytes: number | null) =>
    bytes === null ? messages.none : sizeFormatter.format(bytes)

  const result = data?.recent.find((run) => run.id === requestedRun)
  const waitingForRun = requestedRun !== null && !data?.recent.some((run) => run.id >= requestedRun)
  const running = Boolean(data?.recent.some((run) => run.status === 'running')) || waitingForRun
  const nextDue = data?.nextDueAt
  const dueLabel = nextDue
    ? Date.parse(nextDue) <= Date.now()
      ? messages.dueNow
      : formatDate(nextDue)
    : messages.none

  return (
    <section className="field-type" aria-label={messages.status}>
      <h2>{messages.status}</h2>
      {unavailable ? <p role="status">{messages.unavailable}</p> : null}
      {data ? (
        <>
          <p>{messages[data.storage]}</p>
          {data.storage === 'missing' ? (
            <ul>
              {backupStorageVariables.map((name) => (
                <li key={name}>
                  <code>{name}</code>
                </li>
              ))}
            </ul>
          ) : null}
          <dl>
            <dt>{messages.lastSuccess}</dt>
            <dd>
              {data.lastSuccess?.finishedAt
                ? `${formatDate(data.lastSuccess.finishedAt)} · ${formatSize(data.lastSuccess.sizeBytes)}`
                : messages.none}
            </dd>
            <dt>{messages.lastFailure}</dt>
            <dd>
              {data.lastFailure?.finishedAt
                ? `${formatDate(data.lastFailure.finishedAt)} · ${data.lastFailure.error ? diagnostic(data.lastFailure.error) : messages.failed}`
                : messages.none}
            </dd>
            <dt>{messages.nextDue}</dt>
            <dd>{dueLabel}</dd>
          </dl>
        </>
      ) : null}
      <Button
        buttonStyle="secondary"
        disabled={unavailable || data?.storage !== 'configured' || submitting || running}
        onClick={() => void startBackup()}
        type="button"
      >
        {submitting ? messages.starting : messages.start}
      </Button>
      <div role="status">
        {notice ? messages[notice] : null}
        {running && !notice ? messages.running : null}
        {result && result.status !== 'running' && !notice
          ? `${messages[result.status]}${result.error ? ` · ${diagnostic(result.error)}` : ''}`
          : null}
      </div>
      {data ? (
        <>
          <h3>{messages.recent}</h3>
          {data.recent.length ? (
            <div style={{ overflowX: 'auto' }}>
              <table cellPadding={8}>
                <thead>
                  <tr>
                    {[
                      messages.startedAt,
                      messages.trigger,
                      messages.outcome,
                      messages.size,
                      messages.details,
                    ].map((label) => (
                      <th key={label} scope="col">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.recent.map((run) => (
                    <tr key={run.id}>
                      <td>{formatDate(run.startedAt)}</td>
                      <td>{messages[run.trigger]}</td>
                      <td>{messages[run.status]}</td>
                      <td>{formatSize(run.sizeBytes)}</td>
                      <td>
                        {[run.error, run.warning]
                          .filter((issue): issue is string => Boolean(issue))
                          .map(diagnostic)
                          .join(' ') || messages.none}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>{messages.noRuns}</p>
          )}
        </>
      ) : null}
    </section>
  )
}
