'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { copyText, packageLink, shareTokenLabel } from '@/lib/clipboard'
import { formatDate } from '@/lib/format'
import type { PackageSummary } from '@/lib/types'

type AlbumOption = { id: string; title: string }

export default function PackagesClient({
  packages,
  albums,
  baseUrl,
  demo,
}: {
  packages: PackageSummary[]
  albums: AlbumOption[]
  baseUrl: string
  demo: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [form, setForm] = useState({
    name: '',
    tier: '',
    password: '',
    albumIds: [] as string[],
  })

  function toggleFormAlbum(albumId: string) {
    setForm((prev) => ({
      ...prev,
      albumIds: prev.albumIds.includes(albumId)
        ? prev.albumIds.filter((id) => id !== albumId)
        : [...prev.albumIds, albumId],
    }))
  }

  async function createPackage(event: FormEvent) {
    event.preventDefault()
    if (demo) {
      setError('Im Demo-Modus lässt sich kein Paket anlegen.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/packages', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        setError(data.error ?? 'Paket konnte nicht angelegt werden.')
        return
      }
      setForm({ name: '', tier: '', password: '', albumIds: [] })
      setOpen(false)
      router.refresh()
    } catch {
      setError('Keine Verbindung. Bitte erneut versuchen.')
    } finally {
      setBusy(false)
    }
  }

  async function toggleAlbum(pkg: PackageSummary, albumId: string) {
    const albumIds = pkg.albumIds.includes(albumId)
      ? pkg.albumIds.filter((id) => id !== albumId)
      : [...pkg.albumIds, albumId]
    setBusy(true)
    await fetch(`/api/packages/${pkg.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ albumIds }),
    })
    setBusy(false)
    router.refresh()
  }

  async function copyLink(pkg: PackageSummary) {
    const ok = await copyText(packageLink(pkg.shareToken, baseUrl))
    setCopied(ok ? pkg.id : null)
    setTimeout(() => setCopied(null), 2000)
  }

  async function regenerate(pkg: PackageSummary) {
    if (demo) return
    const sure = window.confirm(
      `Neuen Link für „${pkg.name}“ erzeugen? Der bisherige Link funktioniert danach nicht mehr.`,
    )
    if (!sure) return
    setBusy(true)
    await fetch(`/api/packages/${pkg.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ regenerateToken: true }),
    })
    setBusy(false)
    router.refresh()
  }

  async function remove(pkg: PackageSummary) {
    if (demo) return
    const sure = window.confirm(
      `Paket „${pkg.name}“ löschen? Die Alben selbst bleiben.`,
    )
    if (!sure) return
    setBusy(true)
    await fetch(`/api/packages/${pkg.id}`, { method: 'DELETE' })
    setBusy(false)
    router.refresh()
  }

  return (
    <section className="section" style={{ marginTop: 0 }}>
      <div className="section-head">
        <span className="section-title">Pakete</span>
        <span className="hint">Ein Link pro Abo-Stufe, darin mehrere Alben</span>
      </div>

      <div className="row" style={{ marginBottom: 14 }}>
        <button
          className="btn btn-sm btn-primary"
          type="button"
          onClick={() => setOpen((value) => !value)}
          disabled={demo}
        >
          {open ? 'Schließen' : '+ Neues Paket'}
        </button>
      </div>

      {open ? (
        <form className="card" onSubmit={createPackage} style={{ marginBottom: 16 }}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="package-name">Name</label>
              <input
                id="package-name"
                className="input"
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="z. B. Gold – alles"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="package-tier">Stufe</label>
              <input
                id="package-tier"
                className="input"
                value={form.tier}
                onChange={(event) =>
                  setForm({ ...form, tier: event.target.value })
                }
                placeholder="z. B. Gold"
                maxLength={30}
              />
            </div>
            <div className="field">
              <label htmlFor="package-password">Passwort (optional)</label>
              <input
                id="package-password"
                className="input"
                value={form.password}
                onChange={(event) =>
                  setForm({ ...form, password: event.target.value })
                }
                placeholder="mindestens 4 Zeichen"
              />
            </div>
          </div>

          <div className="label" style={{ margin: '16px 0 8px' }}>
            Alben im Paket
          </div>
          <div className="stack" style={{ gap: 8 }}>
            {albums.map((album) => (
              <label className="check" key={album.id}>
                <input
                  type="checkbox"
                  checked={form.albumIds.includes(album.id)}
                  onChange={() => toggleFormAlbum(album.id)}
                />
                {album.title}
              </label>
            ))}
            {albums.length === 0 ? (
              <p className="hint">Lege zuerst ein Album an.</p>
            ) : null}
          </div>

          {error ? (
            <p className="error" style={{ marginTop: 14 }}>
              {error}
            </p>
          ) : null}

          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? 'Wird angelegt …' : 'Paket anlegen'}
            </button>
          </div>
        </form>
      ) : null}

      {packages.length === 0 ? (
        <div className="card card-tight">
          <p className="hint">
            Noch kein Paket. Ein Paket ist ein Link für eine Abo-Stufe – darin
            können mehrere Alben liegen.
          </p>
        </div>
      ) : (
        <div className="stack">
          {packages.map((pkg) => (
            <article className="card card-tight" key={pkg.id}>
              <div className="spread" style={{ gap: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <div className="album-title">{pkg.name}</div>
                  <div className="hero-meta" style={{ marginTop: 6 }}>
                    {pkg.tier ? (
                      <span className="badge badge-accent">Stufe {pkg.tier}</span>
                    ) : null}
                    <span className="badge">
                      {pkg.count} {pkg.count === 1 ? 'Album' : 'Alben'}
                    </span>
                    <span className="badge">
                      {pkg.hasPassword ? 'Passwortgeschützt' : 'Nur über Link'}
                    </span>
                    <span className="badge">bis {formatDate(pkg.expiresAt)}</span>
                  </div>
                </div>
                <button
                  className="btn btn-sm btn-primary"
                  type="button"
                  onClick={() => copyLink(pkg)}
                >
                  {copied === pkg.id ? 'Kopiert ✓' : 'Link kopieren'}
                </button>
              </div>

              <div className="share-actions">
                <button
                  className="share-action"
                  type="button"
                  onClick={() =>
                    setEditing((value) => (value === pkg.id ? null : pkg.id))
                  }
                >
                  {editing === pkg.id ? 'Fertig' : 'Alben wählen'}
                </button>
                <span className="share-dot" aria-hidden="true" />
                <a
                  className="share-action"
                  href={`/p/${pkg.shareToken}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Vorschau ansehen ↗
                </a>
                <span className="share-dot" aria-hidden="true" />
                <button
                  className="share-action"
                  type="button"
                  onClick={() => regenerate(pkg)}
                  disabled={busy || demo}
                >
                  Neu erzeugen
                </button>
                <span className="share-dot" aria-hidden="true" />
                <button
                  className="share-action"
                  type="button"
                  onClick={() => remove(pkg)}
                  disabled={busy || demo}
                >
                  Löschen
                </button>
              </div>

              {editing === pkg.id ? (
                <div className="stack" style={{ gap: 8, marginTop: 12 }}>
                  {albums.map((album) => (
                    <label className="check" key={album.id}>
                      <input
                        type="checkbox"
                        checked={pkg.albumIds.includes(album.id)}
                        onChange={() => toggleAlbum(pkg, album.id)}
                        disabled={busy || demo}
                      />
                      {album.title}
                    </label>
                  ))}
                  {albums.length === 0 ? (
                    <p className="hint">Lege zuerst ein Album an.</p>
                  ) : null}
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
