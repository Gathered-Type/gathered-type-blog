'use client'

import { browserSettings } from '@/site-pack/generated/browser'

import { useDocumentDrawer, useDocumentInfo, useListDrawer } from '@payloadcms/ui'
import { FileText, FolderOpen, Plus, Upload } from 'lucide-react'
import type { CollectionSlug } from 'payload'
import { useCallback, useEffect, useId, useRef, useState } from 'react'

import { mediaUploadMaxBytes, mediaUploadMimeTypes } from '@/lib/media-upload'
import type { Media, PostDownload } from '@/payload-types'

type MediaFile = Pick<Media, 'id' | 'filename'>
type SelectedFile = { upload: File } | { media: MediaFile }
type Download = Omit<PostDownload, 'file'> & { file: number | MediaFile }

const libraryCollections: CollectionSlug[] = ['media']
const numberFormat = new Intl.NumberFormat(browserSettings.editorialLocale)
const button = 'post-editor-guide__button'
const primaryButton = `${button} post-editor-guide__button--primary`

function buttonText(filename: string) {
  return filename.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || filename
}

function mediaId(download: Download) {
  return typeof download.file === 'object' ? download.file.id : download.file
}

async function readDownloads(post: number, signal?: AbortSignal) {
  const query = new URLSearchParams({
    'where[post][equals]': String(post),
    depth: '1',
    pagination: 'false',
    sort: 'id',
    'populate[media][filename]': 'true',
  })
  const response = await fetch(`/api/post-downloads?${query}`, { signal, cache: 'no-store' })
  if (!response.ok) throw new Error('Could not load downloads.')
  const { docs } = (await response.json()) as { docs: Download[] }
  return docs
}

async function uploadMedia(file: File) {
  const body = new FormData()
  body.set('file', file)
  body.set('_payload', '{}')
  const response = await fetch('/api/media', { method: 'POST', body }).catch(() => null)
  if (response?.status === 413) throw new Error('Choose a file that is 64 MB or smaller.')
  if (!response?.ok) throw new Error('Could not upload the file. Check the file type or try again.')
  const result = await (response.json() as Promise<{ doc?: MediaFile }>).catch(() => null)
  if (!result?.doc) throw new Error('Could not confirm the upload. Check the library before uploading again.')
  return result.doc
}

function DownloadRow({
  download,
  canEdit,
  onChange,
}: {
  download: Download
  canEdit: boolean
  onChange: () => void
}) {
  const [EditDrawer, EditButton, { closeDrawer }] = useDocumentDrawer({
    collectionSlug: 'post-downloads',
    id: download.id,
  })
  const filename = typeof download.file === 'object' ? download.file.filename : null
  const count = (download.downloadsImported ?? 0) + (download.downloadsLive ?? 0)
  const onSave = () => {
    closeDrawer()
    onChange()
  }

  return (
    <li className="post-downloads__row">
      <FileText aria-hidden="true" size={19} />
      <div className="post-downloads__name">
        <strong>{download.label}</strong>
        {filename && <span>{filename}</span>}
      </div>
      <span className="post-downloads__count">
        {numberFormat.format(count)} {count === 1 ? 'download' : 'downloads'}
      </span>
      {canEdit && (
        <>
          <EditButton className={button} aria-label={`Edit ${download.label}`}>Edit</EditButton>
          <EditDrawer onSave={onSave} onDelete={onSave} />
        </>
      )}
    </li>
  )
}

export function PostDownloadsField({ readOnly }: { readOnly?: boolean }) {
  const { hasSavePermission, id, isTrashed } = useDocumentInfo()
  const post = Number(id)
  const hasPost = Number.isInteger(post) && post > 0
  return <PostDownloads key={id ?? 'new'} post={hasPost ? post : null} canEdit={Boolean(hasSavePermission && !readOnly && !isTrashed)} />
}

function PostDownloads({ post, canEdit }: { post: number | null; canEdit: boolean }) {
  const [LibraryDrawer, , { openDrawer, closeDrawer }] = useListDrawer({
    collectionSlugs: libraryCollections,
    uploads: true,
  })
  const [downloads, setDownloads] = useState<Download[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [adding, setAdding] = useState(false)
  const [selected, setSelected] = useState<SelectedFile | null>(null)
  const [label, setLabel] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const inputId = useId()
  const busy = useRef(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const labelInput = useRef<HTMLInputElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const uploadButton = useRef<HTMLButtonElement>(null)

  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (post === null) return
    setLoadFailed(false)
    try {
      const next = await readDownloads(post, signal)
      if (!signal?.aborted) setDownloads(next)
    } catch {
      if (!signal?.aborted) setLoadFailed(true)
    }
  }, [post])

  useEffect(() => {
    const controller = new AbortController()
    void refresh(controller.signal)
    return () => controller.abort()
  }, [refresh])

  function chooseFile(file: SelectedFile) {
    const filename = 'upload' in file ? file.upload.name : file.media.filename
    if ('upload' in file && (file.upload.size === 0 || file.upload.size > mediaUploadMaxBytes)) {
      setSelected(null)
      setLabel('')
      setError(file.upload.size === 0 ? 'This file is empty. Choose another file.' : 'Choose a file that is 64 MB or smaller.')
      return
    }
    setSelected(file)
    setError('')
    setLabel(buttonText(filename || 'Download file'))
    requestAnimationFrame(() => labelInput.current?.focus())
  }

  function closeForm() {
    setAdding(false)
    setSelected(null)
    setLabel('')
    setError('')
    requestAnimationFrame(() => addButton.current?.focus())
  }

  async function attach() {
    if (post === null || !canEdit || !selected || !label.trim() || busy.current) return
    busy.current = true
    setSaving(true)
    setError('')
    const text = label.trim()
    let file = 'media' in selected ? selected.media : null
    try {
      if (!file && 'upload' in selected) {
        file = await uploadMedia(selected.upload)
        // Keep the saved file selected if the attachment request needs a retry.
        setSelected({ media: file })
      }
      if (!file) return
      const fileId = file.id
      if (downloads?.some((download) => mediaId(download) === fileId)) {
        setError('This file is already attached. Choose another file or edit the existing download.')
        return
      }

      const response = await fetch('/api/post-downloads?depth=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ post, file: fileId, label: text }),
      }).catch(() => null)
      const result = response?.ok
        ? await (response.json() as Promise<{ doc: Download }>).catch(() => null)
        : null
      if (result?.doc) {
        const saved = { ...result.doc, file: typeof result.doc.file === 'object' ? result.doc.file : file }
        setDownloads((current) => [...(current ?? []).filter(({ id }) => id !== saved.id), saved])
      } else {
        const current = await readDownloads(post).catch(() => null)
        if (current) setDownloads(current)
        const attached = current?.find((download) => mediaId(download) === fileId)
        if (attached?.label !== text) {
          setError(attached
            ? 'This file is already attached. Choose another file or edit the existing download.'
            : 'Could not attach the file. Click Add download to try again.')
          return
        }
      }
      closeForm()
      setStatus(`Added ${text}.`)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not add the download. Try again.')
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

  const selectedName = selected && ('upload' in selected ? selected.upload.name : selected.media.filename)

  return (
    <section className="post-downloads" aria-labelledby={`${inputId}-heading`}>
      <h3 id={`${inputId}-heading`}>Downloads</h3>
      <p className="post-downloads__hint">Files readers can download from this post.</p>
      {post === null && <p role="status">Save a draft first to add a download.</p>}
      {post !== null && !downloads && !loadFailed && <p role="status">Loading downloads…</p>}
      {loadFailed && (
        <p role="alert">
          Could not load downloads. <button type="button" onClick={() => void refresh()} className="post-editor-guide__skip">Try again</button>
        </p>
      )}
      {downloads && downloads.length > 0 && (
        <ul className="post-downloads__list">
          {downloads.map((download) => (
            <DownloadRow key={download.id} download={download} canEdit={canEdit} onChange={() => void refresh()} />
          ))}
        </ul>
      )}
      <p className="post-downloads__status" role="status">{status}</p>
      {canEdit && downloads && !adding && (
        <button
          type="button"
          className={button}
          ref={addButton}
          onClick={() => {
            setStatus('')
            setAdding(true)
            requestAnimationFrame(() => uploadButton.current?.focus())
          }}
        >
          <Plus aria-hidden="true" size={17} /> Add download
        </button>
      )}
      {canEdit && adding && (
        <div className="post-downloads__form" aria-busy={saving}>
          <div className="post-downloads__file">
            {selectedName && <p><FileText aria-hidden="true" size={17} /> <span>{selectedName}</span></p>}
            <input
              id={`${inputId}-file`}
              ref={fileInput}
              type="file"
              accept={mediaUploadMimeTypes.join(',')}
              hidden
              onChange={(event) => {
                const file = event.currentTarget.files?.[0]
                if (file) chooseFile({ upload: file })
                event.currentTarget.value = ''
              }}
            />
            <div className="post-downloads__actions">
              <button type="button" className={button} ref={uploadButton} disabled={saving} onClick={() => fileInput.current?.click()}>
                <Upload aria-hidden="true" size={16} /> {selected ? 'Upload a different file' : 'Upload file'}
              </button>
              <button type="button" className={button} disabled={saving} onClick={openDrawer}>
                <FolderOpen aria-hidden="true" size={16} /> Choose from library
              </button>
            </div>
          </div>
          <div className="post-downloads__text">
            <label htmlFor={`${inputId}-label`}>Button text</label>
            <input
              id={`${inputId}-label`}
              ref={labelInput}
              type="text"
              value={label}
              placeholder="Study guide (PDF)"
              disabled={saving}
              aria-describedby={`${inputId}-label-help`}
              onChange={(event) => setLabel(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
                event.preventDefault()
                void attach()
              }}
            />
            <p id={`${inputId}-label-help`} className="post-downloads__hint">Use the name readers should see on the download button.</p>
          </div>
          {error && <p className="post-downloads__error" role="alert">{error}</p>}
          <div className="post-downloads__actions">
            <button type="button" className={primaryButton} disabled={saving || !selected || !label.trim()} onClick={() => void attach()}>
              {saving ? 'Adding download…' : 'Add download'}
            </button>
            <button type="button" className={button} disabled={saving} onClick={closeForm}>Cancel</button>
          </div>
          <LibraryDrawer
            allowCreate={false}
            onSelect={({ doc }) => {
              closeDrawer()
              chooseFile({ media: { id: Number(doc.id), filename: typeof doc.filename === 'string' ? doc.filename : null } })
            }}
          />
        </div>
      )}
    </section>
  )
}
