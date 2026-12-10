'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { FormEvent } from 'react'

export default function PasswordGate({
  token,
  creator,
  title,
  hint,
}: {
  token: string
  creator: string
  title: string
  hint?: string
}) {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/s/${token}/unlock`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      if (res.ok) {
        router.refresh()
        return
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      setError(data.error ?? 'Passwort stimmt nicht.')
      setPassword('')
    } catch {
      setError('Keine Verbindung. Bitte noch einmal versuchen.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="center-card">
      <div className="lock-mark">✦</div>
      <div>
        <div className="eyebrow">Geschützt · {creator}</div>
        <h1 style={{ marginTop: 8 }}>{title}</h1>
        <p className="lede" style={{ marginTop: 10 }}>
          Dieses Album ist passwortgeschützt. Das Passwort steht in deiner
          Patreon-Nachricht.
        </p>
        {hint ? (
          <p className="hint" style={{ marginTop: 8 }}>
            {hint}
          </p>
        ) : null}
      </div>
      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="album-password">Passwort</label>
          <input
            id="album-password"
            className="input"
            type="password"
            autoComplete="off"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
            autoFocus
            required
          />
        </div>
        {error ? <p className="error">{error}</p> : null}
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Wird geprüft …' : 'Album öffnen'}
        </button>
      </form>
    </div>
  )
}
