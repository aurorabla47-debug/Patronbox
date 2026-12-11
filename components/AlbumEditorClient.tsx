'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, FormEvent } from 'react'
import {
  copyText,
  randomId,
  shareHost,
  shareLink,
  shareTokenLabel,
} from '@/lib/clipboard'
import { formatBytes, formatDate } from '@/lib/format'
import { apiError, readApi } from '@/lib/response'
import type { Category } from '@/lib/types'

type EditorAlbum = {
  id: string
  title: string
  description: string
  tier: string | null
  shareToken: string
  hasPassword: boolean
  expiresAt: string | null
  allowDownload: boolean
  tipEnabled: boolean
  categories: Category[]
}

type EditorItem = {
  id: string
  name: string
  kind: 'image' | 'video'
  size: number
  categoryId: string | null
  url: string
}

type Upload = {
  id: string
  name: string
  pct: number
  status: 'wartet' | 'läuft' | 'fertig' | 'fehler'
  error?: string
}

function uploadWithProgress(
  url: string,
  file: File,
  onProgress: (pct: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url, true)
    if (file.type) xhr.setRequestHeader('content-type', file.type)
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100))
      }
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve()
      else reject(new Error(`Upload fehlgeschlagen (${xhr.status})`))
    }
    xhr.onerror = () =>
      reject(
        new Error(
          'Netzwerkfehler – der Browser darf nicht direkt zu R2 hochladen. Unter „Speicher einrichten“ auf „CORS setzen“ tippen.',
        ),
      )
    xhr.onabort = () => reject(new Error('Upload abgebrochen'))
    xhr.send(file)
  })
}

export default function AlbumEditorClient({
  album,
  items,
  baseUrl,
  tipReady = true,
  demo = false,
}: {
  album: EditorAlbum
  items: EditorItem[]
  baseUrl: string
  tipReady?: boolean
  demo?: boolean
}) {
  const router = useRouter()
  const fileInput = useRef<HTMLInputElement>(null)

  const [uploads, setUploads] = useState<Upload[]>([])
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [newCategoryOpen, setNewCategoryOpen] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [message, setMessage] = useState<{
    tone: 'ok' | 'error'
    text: string
  } | null>(null)
  const [copied, setCopied] = useState(false)
  const [shareToken, setShareToken] = useState(album.shareToken)

  const [title, setTitle] = useState(album.title)
  const [description, setDescription] = useState(album.description)
  const [tier, setTier] = useState(album.tier ?? '')
  const [allowDownload, setAllowDownload] = useState(album.allowDownload)
  const [tipEnabled, setTipEnabled] = useState(album.tipEnabled)
  const [newPassword, setNewPassword] = useState('')
  const [clearPassword, setClearPassword] = useState(false)

  const categories = album.categories
  const images = items.filter((item) => item.kind === 'image').length
  const videos = items.length - images
  const totalSize = items.reduce((sum, item) => sum + item.size, 0)
  const demoNote = 'Im Demo-Modus wird nichts gespeichert.'
  const visibleItems =
    activeCategory === null
      ? items
      : items.filter((item) => item.categoryId === activeCategory)
  const activeName =
    categories.find((category) => category.id === activeCategory)?.name ?? null

  function patcUpload(id: string, patch: Partial<Upload>) {
    setUploads((prev) =>
      prev.map((upload) => (upload.id === id ? { ...upload, ...patch } : upload)),
    )
  }

  function openPicker() {
    if (demo) {
      setMessage({ tone: 'error', text: demoNote })
      return
    }
    fileInput.current?.click()
  }

  async function uploadFiles(files: File[]) {
    if (demo) {
      setMessage({ tone: 'error', text: demoNote })
      return
    }
    if (files.length === 0) return

    const categoryId = activeCategory
    const jobs = files.map((file) => ({ id: randomId(), file }))
    setUploads((prev) => [
      ...jobs.map((job) => ({
        id: job.id,
        name: job.file.name,
        pct: 0,
        status: 'wartet' as const,
      })),
      ...prev,
    ])

    for (const job of jobs) {
      patcUpload(job.id, { status: 'läuft' })
      try {
        const contentType = job.file.type || 'application/octet-stream'
        const presign = await fetch(`/api/albums/${album.id}/upload`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: job.file.name,
            contentType,
            size: job.file.size,
            categoryId,
          }),
        })
        const answer = await readApi<{
          key?: string
          itemId?: string
          uploadUrl?: string
          error?: string
        }>(presign)
        const target = answer.data
        if (!answer.ok || !target?.key || !target.itemId || !target.uploadUrl) {
          throw new Error(
            apiError(answer, 'Upload konnte nicht vorbereitet werden.'),
          )
        }

        try {
          await uploadWithProgress(target.uploadUrl, job.file, (pct) =>
            patcUpload(job.id, { pct }),
          )
        } catch (uploadError) {
          await fetch(
            `/api/albums/${album.id}/items?item=${target.itemId}`,
            { method: 'DELETE' },
          ).catch(() => undefined)
          throw uploadError
        }

        patcUpload(job.id, { status: 'fertig', pct: 100 })
      } catch (error) {
        patcUpload(job.id, {
          status: 'fehler',
          error: error instanceof Error ? error.message : 'Unbekannter Fehler',
        })
      }
    }

    router.refresh()
    setTimeout(() => {
      setUploads((prev) => prev.filter((upload) => upload.status !== 'fertig'))
    }, 2500)
  }

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    const files = event.target.files ? Array.from(event.target.files) : []
    void uploadFiles(files)
    event.target.value = ''
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    void uploadFiles(Array.from(event.dataTransfer.files))
  }

  async function createCategory(event: FormEvent) {
    event.preventDefault()
    if (demo) {
      setMessage({ tone: 'error', text: demoNote })
      return
    }
    const name = newCategoryName.trim()
    if (!name) return
    setBusy(true)
    const res = await fetch(`/api/albums/${album.id}/categories`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name }),
    })
    const data = (await res.json().catch(() => ({}))) as {
      category?: Category
      error?: string
    }
    setBusy(false)
    if (!res.ok) {
      setMessage({ tone: 'error', text: data.error ?? 'Anlegen fehlgeschlagen.' })
      return
    }
    setNewCategoryName('')
    setNewCategoryOpen(false)
    if (data.category) setActiveCategory(data.category.id)
    router.refresh()
  }

  async function deleteCategory() {
    if (!activeCategory) return
    if (demo) {
      setMessage({ tone: 'error', text: demoNote })
      return
    }
    const sure = window.confirm(
      `Kategorie „${activeName}“ löschen? Die Dateien bleiben, nur ohne Kategorie.`,
    )
    if (!sure) return
    setBusy(true)
    await fetch(
      `/api/albums/${album.id}/categories?category=${activeCategory}`,
      { method: 'DELETE' },
    )
    setBusy(false)
    setActiveCategory(null)
    router.refresh()
  }

  async function assignCategory(item: EditorItem, categoryId: string) {
    if (demo) {
      setMessage({ tone: 'error', text: demoNote })
      return
    }
    setBusy(true)
    const res = await fetch(`/api/albums/${album.id}/items`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ itemId: item.id, categoryId: categoryId || null }),
    })
    setBusy(false)
    if (!res.ok) {
      setMessage({
        tone: 'error',
        text: 'Kategorie konnte nicht gesetzt werden.',
      })
      return
    }
    router.refresh()
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (demo) {
      setMessage({ tone: 'error', text: demoNote })
      return
    }
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch(`/api/albums/${album.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          tier: tier.trim() || null,
          allowDownload,
          tipEnabled,
          clearPassword,
          newPassword: newPassword || undefined,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        setMessage({ tone: 'error', text: data.error ?? 'Speichern fehlgeschlagen.' })
        return
      }
      setNewPassword('')
      setClearPassword(false)
      setMessage({ tone: 'ok', text: 'Gespeichert.' })
      router.refresh()
    } catch {
      setMessage({ tone: 'error', text: 'Keine Verbindung. Bitte erneut versuchen.' })
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    const ok = await copyText(shareLink(shareToken, baseUrl))
    setCopied(ok)
    setTimeout(() => setCopied(false), 2000)
  }

  async function extendMonth() {
    if (demo) {
      setMessage({ tone: 'error', text: demoNote })
      return
    }
    setBusy(true)
    setMessage(null)
    const res = await fetch(`/api/albums/${album.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ extendMonth: true }),
    })
    setBusy(false)
    if (res.ok) {
      setMessage({ tone: 'ok', text: 'Zugang um einen Monat verlängert.' })
      router.refresh()
    } else {
      setMessage({ tone: 'error', text: 'Verlängern hat nicht geklappt.' })
    }
  }

  async function regenerate() {
    if (demo) {
      setMessage({ tone: 'error', text: 'Im Demo-Modus bleibt der Link, wie er ist.' })
      return
    }
    const sure = window.confirm(
      'Neuen Link erzeugen? Der bisherige Link funktioniert danach nicht mehr und der Monat beginnt neu.',
    )
    if (!sure) return
    setBusy(true)
    const res = await fetch(`/api/albums/${album.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ regenerateToken: true }),
    })
    const data = (await res.json().catch(() => ({}))) as { shareToken?: string }
    if (data.shareToken) setShareToken(data.shareToken)
    setBusy(false)
    router.refresh()
  }

  async function removeItem(item: EditorItem) {
    if (demo) {
      setMessage({ tone: 'error', text: demoNote })
      return
    }
    const sure = window.confirm(`„${item.name}“ endgültig löschen?`)
    if (!sure) return
    setBusy(true)
    await fetch(`/api/albums/${album.id}/items?item=${item.id}`, {
      method: 'DELETE',
    })
    setBusy(false)
    router.refresh()
  }

  async function removeAlbum() {
    if (demo) {
      setMessage({ tone: 'error', text: demoNote })
      return
    }
    const sure = window.confirm(
      `Album „${album.title}“ mit ${items.length} Datei(en) endgültig löschen?`,
    )
    if (!sure) return
    setBusy(true)
    await fetch(`/api/albums/${album.id}`, { method: 'DELETE' })
    router.push('/')
  }

  return (
    <>
      {demo ? (
        <div className="note">
          <span>
            <strong>Demo-Modus.</strong> Beispieldaten – Änderungen sind
            ausgeschaltet.
          </span>
          <Link className="btn-link" href="/einrichten">
            Speicher einrichten
          </Link>
        </div>
      ) : null}

      <header className="page-head">
        <h1 className="display">{album.title}</h1>
        <div className="hero-meta">
          <span className="badge">
            {images} {images === 1 ? 'Bild' : 'Bilder'}
          </span>
          <span className="badge">
            {videos} {videos === 1 ? 'Video' : 'Videos'}
          </span>
          <span className="badge">
            {categories.length === 1
              ? '1 Kategorie'
              : `${categories.length} Kategorien`}
          </span>
          <span className="badge">
            {album.hasPassword ? 'Passwortgeschützt' : 'Nur über Link'}
          </span>
          {album.tier ? (
            <span className="badge badge-accent">Stufe {album.tier}</span>
          ) : null}
        </div>
      </header>

      <section className="section">
        <div className="section-head">
          <span className="section-title">Freigabe</span>
          <span className="hint">Diesen Link bekommen deine Mitglieder</span>
        </div>
        <div className="share-card">
          <div className="share-link">
            <span className="share-icon" aria-hidden="true">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              >
                <path d="M10 13.5a4.5 4.5 0 0 0 6.4 0l2.1-2.1a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2" />
                <path d="M14 10.5a4.5 4.5 0 0 0-6.4 0l-2.1 2.1a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2" />
              </svg>
            </span>
            <span className="share-text">
              <span className="share-domain">{shareHost(baseUrl)}</span>
              <span className="share-token">/s/{shareTokenLabel(shareToken)}</span>
            </span>
          </div>
          <button
            className="btn btn-primary btn-sm"
            type="button"
            onClick={copy}
          >
            {copied ? 'Kopiert ✓' : 'Kopieren'}
          </button>
        </div>

        <div className="share-actions">
          <Link
            className="share-action"
            href={`/s/${shareToken}`}
            target="_blank"
            rel="noreferrer"
          >
            Vorschau ansehen ↗
          </Link>
          <span className="share-dot" aria-hidden="true" />
          <button
            className="share-action"
            type="button"
            onClick={regenerate}
            disabled={busy || demo}
          >
            Link neu erzeugen
          </button>
        </div>
      </section>

      <div className="two-col section">
        <section className="stack">
          <div className="section-head">
            <span className="section-title">Dateien</span>
            <span className="hint">
              {items.length === 1 ? '1 Datei' : `${items.length} Dateien`}
              {totalSize > 0 ? ` · ${formatBytes(totalSize)}` : ''}
            </span>
          </div>

          <div className="chips">
            <button
              className={`chip ${activeCategory === null ? 'active' : ''}`}
              type="button"
              onClick={() => setActiveCategory(null)}
            >
              Alle<span>{items.length}</span>
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                className={`chip ${activeCategory === category.id ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveCategory(category.id)}
              >
                {category.name}
                <span>
                  {items.filter((item) => item.categoryId === category.id).length}
                </span>
              </button>
            ))}
            {newCategoryOpen ? (
              <form className="chip-form" onSubmit={createCategory}>
                <input
                  className="input chip-input"
                  value={newCategoryName}
                  onChange={(event) => setNewCategoryName(event.target.value)}
                  placeholder="Kategorie"
                  autoFocus
                  maxLength={40}
                />
                <button className="btn btn-sm" type="submit" disabled={busy}>
                  Anlegen
                </button>
                <button
                  className="btn-link"
                  type="button"
                  onClick={() => {
                    setNewCategoryOpen(false)
                    setNewCategoryName('')
                  }}
                >
                  Abbrechen
                </button>
              </form>
            ) : (
              <button
                className="chip-add"
                type="button"
                disabled={demo}
                onClick={() => setNewCategoryOpen(true)}
              >
                + Kategorie
              </button>
            )}
            {activeCategory !== null ? (
              <button
                className="btn-link"
                type="button"
                disabled={busy || demo}
                onClick={deleteCategory}
              >
                Kategorie löschen
              </button>
            ) : null}
          </div>

          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onClick={openPicker}
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') openPicker()
            }}
          >
            <input
              ref={fileInput}
              type="file"
              accept="image/*,video/*"
              multiple
              disabled={demo}
              onChange={onPick}
            />
            <div className="dropzone-title">Bilder und Videos hierher</div>
            <p className="hint">
              {activeName
                ? `Landet in „${activeName}“ · bis 2 GB pro Datei`
                : 'Tippen oder hineinziehen · bis 2 GB pro Datei'}
            </p>
          </div>

          {uploads.length > 0 ? (
            <div className="card card-tight">
              <div className="upload-list">
                {uploads.map((upload) => (
                  <div className="upload-row" key={upload.id}>
                    <span className="upload-name">{upload.name}</span>
                    <span className="hint">
                      {upload.status === 'fehler'
                        ? 'Fehler'
                        : upload.status === 'fertig'
                          ? 'Fertig'
                          : upload.status === 'wartet'
                            ? 'Wartet'
                            : `${upload.pct} %`}
                    </span>
                    <div className="progress">
                      <span
                        style={{
                          width: `${upload.status === 'fehler' ? 100 : upload.pct}%`,
                        }}
                      />
                    </div>
                    {upload.error ? (
                      <span className="error" style={{ gridColumn: '1 / -1' }}>
                        {upload.error}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {visibleItems.length > 0 ? (
            <div className="tile-grid">
              {visibleItems.map((item) => (
                <div className="tile" key={item.id}>
                  <div className="tile-media">
                    {item.kind === 'image' ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={item.url} alt={item.name} loading="lazy" />
                    ) : (
                      <Link
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="tile-video"
                      >
                        <video
                          src={item.url}
                          preload="metadata"
                          muted
                          playsInline
                        />
                        <span className="play-badge" aria-hidden="true" />
                      </Link>
                    )}
                    <span className="tile-name">{item.name}</span>
                    <button
                      className="tile-remove"
                      type="button"
                      title="Datei löschen"
                      disabled={busy || demo}
                      onClick={() => removeItem(item)}
                    >
                      ×
                    </button>
                  </div>
                  {categories.length > 0 ? (
                    <select
                      className="tile-select"
                      value={item.categoryId ?? ''}
                      onChange={(event) =>
                        assignCategory(item, event.target.value)
                      }
                      disabled={busy || demo}
                      aria-label={`Kategorie für ${item.name}`}
                    >
                      <option value="">Ohne Kategorie</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="hint">
              {activeName
                ? `In „${activeName}“ ist noch nichts.`
                : 'Noch nichts hochgeladen.'}
            </p>
          )}
        </section>

        <form className="card" onSubmit={save}>
          <div className="section-title" style={{ marginBottom: 14 }}>
            Einstellungen
          </div>

          <div className="group">
            <div className="field">
              <label htmlFor="album-title">Titel</label>
              <input
                id="album-title"
                className="input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="album-description">Beschreibung</label>
              <textarea
                id="album-description"
                className="textarea"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Ein paar Worte für deine Mitglieder"
              />
            </div>
            <div className="field">
              <label htmlFor="album-tier">Stufe (optional)</label>
              <input
                id="album-tier"
                className="input"
                value={tier}
                onChange={(event) => setTier(event.target.value)}
                placeholder="z. B. Gold"
                maxLength={30}
              />
            </div>
          </div>

          <div className="divider" />

          <div className="label" style={{ marginBottom: 10 }}>
            Zugang
          </div>
          <div className="group">
            <div className="field">
              <label htmlFor="album-password">
                {album.hasPassword
                  ? 'Neues Passwort (optional)'
                  : 'Passwort (optional)'}
              </label>
              <input
                id="album-password"
                className="input"
                type="text"
                value={newPassword}
                onChange={(event) => {
                  setNewPassword(event.target.value)
                  setClearPassword(false)
                }}
                placeholder={
                  album.hasPassword
                    ? 'leer lassen = Passwort behalten'
                    : 'mindestens 4 Zeichen'
                }
              />
            </div>
            {album.hasPassword ? (
              <label className="check">
                <input
                  type="checkbox"
                  checked={clearPassword}
                  onChange={(event) => {
                    setClearPassword(event.target.checked)
                    if (event.target.checked) setNewPassword('')
                  }}
                />
                Passwortschutz entfernen
              </label>
            ) : null}
            <label className="check">
              <input
                type="checkbox"
                checked={allowDownload}
                onChange={(event) => setAllowDownload(event.target.checked)}
              />
              Downloads erlauben
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={tipEnabled}
                onChange={(event) => setTipEnabled(event.target.checked)}
              />
              Trinkgeld über PayPal anbieten
            </label>
            {tipEnabled && !tipReady ? (
              <p className="hint">
                Sichtbar wird es erst, wenn unter API Keys <code>TIP_URL</code>{' '}
                steht (dein PayPal.Me-Link, z. B. https://paypal.me/toooons).
              </p>
            ) : null}
            <div className="extend-row">
              <span className="hint">
                Gültig bis {formatDate(album.expiresAt)}
              </span>
              <button
                className="btn btn-sm"
                type="button"
                disabled={busy || demo}
                onClick={extendMonth}
              >
                + 1 Monat
              </button>
            </div>
          </div>

          {message ? (
            <p
              className={message.tone === 'ok' ? 'ok' : 'error'}
              style={{ marginTop: 14 }}
            >
              {message.text}
            </p>
          ) : null}

          <div className="row" style={{ marginTop: 16 }}>
            <button
              className="btn btn-primary"
              type="submit"
              disabled={busy || demo}
            >
              {busy ? 'Speichert …' : 'Speichern'}
            </button>
          </div>

          <div className="divider" />

          <button
            className="btn btn-danger"
            type="button"
            disabled={busy || demo}
            onClick={removeAlbum}
          >
            Album löschen
          </button>
        </form>
      </div>

      <p className="footer-note">
        Wer den Link nicht kennt, sieht nichts. Passwörter liegen nur gehasht im
        Speicher, und ein neuer Link macht alte Verweise wertlos.
      </p>
    </>
  )
}
