'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import Wordmark from '@/components/Wordmark'

export default function LoginScreen({ fallback }: { fallback: boolean }) {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      if (res.ok) {
        router.refresh()
        return
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      setError(data.error ?? 'Anmeldung fehlgeschlagen.')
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
        <h1>
          <Wordmark size={30} />
        </h1>
        <p className="lede" style={{ marginTop: 10 }}>
          Bilder und Videos für deine zahlenden Mitglieder.
        </p>
      </div>

      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="password">Passwort</label>
          <input
            id="password"
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
            autoFocus
            required
          />
        </div>
        {error ? <p className="error">{error}</p> : null}
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Einen Moment …' : 'Anmelden'}
        </button>
      </form>

      {fallback ? (
        <p className="hint">
          Vorläufiges Passwort: <strong>12345</strong> – setze vor dem Teilen ein
          eigenes unter API Keys → OWNER_PASSWORD, dann gilt nur noch das.
        </p>
      ) : null}
    </div>
  )
}
