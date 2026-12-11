'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { copyText, shareLink } from '@/lib/clipboard'
import { formatDate } from '@/lib/format'
import { apiError, readApi } from '@/lib/response'
import type { AlbumSummary } from '@/lib/types'

export default function DashboardClient({
  albums,
  baseUrl,
  demo = false,
}: {
  albums: AlbumSummary[]
  baseUrl: string
  demo?: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(!demo && albums.length === 0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [form, setForm] = useState({
    title: '',
    description: '',
    tier: '',
    password: '',
    allowDownload: false,
  })

  async function createAlbum(event: FormEvent) {
    event.preventDefault()
    if (demo) {
      setError('Im Demo-Modus lässt sich kein Album anlegen.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/albums', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(form),
      })
      const answer = await readApi<{ id?: string; error?: string }>(res)
      if (!answer.ok || !answer.data?.id) {
        setError(apiError(answer, 'Album konnte nicht angelegt werden.'))
        return
      }
      router.push(`/a/${answer.data.id}`)
    } catch {
      setError('Keine Verbindung. Bitte noch einmal versuchen.')
    } finally {
      setBusy(false)
    }
  }

  async function copy(album: AlbumSummary) {
    const ok = await copyText(shareLink(album.shareToken, baseUrl))
    setCopied(ok ? album.id : null)
    setTimeout(() => setCopied(null), 2000)
  }

  async function remove(album: AlbumSummary) {
    const sure = window.confirm(
      `Album „${album.title}“ mit ${album.count} Datei(en) endgültig löschen? Die Dateien verschwinden aus dem Speicher.`,
    )
    if (!sure) return
    setBusy(true)
    await fetch(`/api/albums/${album.id}`, { method: 'DELETE' })
    setBusy(false)
    router.refresh()
  }

  return (
    <>
      <div className="spread">
        <div>
          <h1 className="display">Alben</h1>
          <p className="lede" style={{ marginTop: 8 }}>
            Jedes Album hat einen eigenen geheimen Link – für deine zahlenden
            Mitglieder.
          </p>
        </div>
        <button
          className="btn btn-primary"
          type="button"
          onClick={() => setOpen((value) => !value)}
          disabled={demo}
          title={demo ? 'Im Demo-Modus nicht verfügbar' : undefined}
        >
          {open ? 'Schließen' : 'Neues Album'}
        </button>
      </div>

      {open ? (
        <form className="card section" onSubmit={createAlbum}>
          <div className="section-head">
            <span className="section-title">Neues Album</span>
            <span className="hint">Zugang: 1 Monat ab heute, später verlängerbar.</span>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="title">Titel</label>
              <input
                id="title"
                className="input"
                value={form.title}
                onChange={(event) =>
                  setForm({ ...form, title: event.target.value })
                }
                placeholder="Shooting im Oktober"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="tier">Stufe (optional)</label>
              <input
                id="tier"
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
              <label htmlFor="password">Extra-Passwort (optional)</label>
              <input
                id="password"
                className="input"
                type="text"
                value={form.password}
                onChange={(event) =>
                  setForm({ ...form, password: event.target.value })
                }
                placeholder="mindestens 4 Zeichen"
              />
            </div>
          </div>
          <div className="field" style={{ marginTop: 16 }}>
            <label htmlFor="description">Beschreibung (optional)</label>
            <textarea
              id="description"
              className="textarea"
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
              placeholder="Was bekommen die Mitglieder hier zu sehen?"
            />
          </div>
          <label className="check" style={{ marginTop: 16 }}>
            <input
              type="checkbox"
              checked={form.allowDownload}
              onChange={(event) =>
                setForm({ ...form, allowDownload: event.target.checked })
              }
            />
            Downloads erlauben (ausgeschaltet: nur ansehen)
          </label>
          {error ? (
            <p className="error" style={{ marginTop: 14 }}>
              {error}
            </p>
          ) : null}
          <div className="row" style={{ marginTop: 18 }}>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? 'Wird angelegt …' : 'Album anlegen'}
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => setOpen(false)}
            >
              Abbrechen
            </button>
          </div>
        </form>
      ) : null}

      <section className="section">
        {albums.length === 0 ? (
          <div className="card">
            <p className="lede">
              Noch kein Album. Lege oben eines an, lade Bilder und Videos hoch
              und teile den Link.
            </p>
          </div>
        ) : (
          <div className="album-grid">
            {albums.map((album) => (
              <article className="album-card" key={album.id}>
                <div className="album-cover">
                  {album.coverUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={album.coverUrl} alt="" loading="lazy" />
                  ) : (
                    <div className="placeholder">Neues Album</div>
                  )}
                </div>
                <div className="album-body">
                  <Link href={`/a/${album.id}`} className="album-title">
                    {album.title}
                  </Link>
                  <div className="hero-meta" style={{ marginTop: 0 }}>
                    {album.tier ? (
                      <span className="badge badge-accent">Stufe {album.tier}</span>
                    ) : null}
                    <span className="badge">
                      {album.count} {album.count === 1 ? 'Datei' : 'Dateien'}
                    </span>
                    {album.hasPassword ? (
                      <span className="badge badge-accent">Passwort</span>
                    ) : null}
                    {album.expiresAt ? (
                      <span className="badge">
                        bis {formatDate(album.expiresAt)}
                      </span>
                    ) : null}
                  </div>
                  <div className="album-actions">
                    <Link className="btn btn-sm" href={`/a/${album.id}`}>
                      Öffnen
                    </Link>
                    <button
                      className="btn btn-sm btn-ghost"
                      type="button"
                      onClick={() => copy(album)}
                    >
                      {copied === album.id ? 'Kopiert ✓' : 'Link kopieren'}
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      type="button"
                      disabled={busy || demo}
                      onClick={() => remove(album)}
                    >
                      Löschen
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <p className="footer-note">
        {demo
          ? 'Demo-Modus: Beispieldaten aus dem Projekt, nichts wird gespeichert. Echte Uploads laufen in deinen eigenen Cloudflare-R2-Bucket.'
          : 'Gespeichert wird in deinem eigenen Cloudflare-R2-Bucket. Links sind zufällig, nicht erratbar und lassen sich jederzeit neu erzeugen.'}
      </p>
    </>
  )
}
