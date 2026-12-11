'use client'

import { useState } from 'react'

export default function CorsSetup({ configured }: { configured: boolean }) {
  const [state, setState] = useState<'ruhe' | 'läuft' | 'fertig' | 'fehler'>(
    'ruhe',
  )
  const [message, setMessage] = useState('')

  async function run() {
    setState('läuft')
    setMessage('')
    try {
      const res = await fetch('/api/setup/cors', { method: 'POST' })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (res.ok) {
        setState('fertig')
        setMessage(
          'Gesetzt. Jetzt das Album öffnen und das Bild noch einmal hochladen.',
        )
        return
      }
      setState('fehler')
      setMessage(data.error ?? 'Hat nicht geklappt.')
    } catch {
      setState('fehler')
      setMessage('Keine Verbindung.')
    }
  }

  if (!configured) return null

  return (
    <div className="card section">
      <div className="section-title" style={{ marginBottom: 8 }}>
        CORS für Uploads
      </div>
      <p className="hint" style={{ marginBottom: 12 }}>
        „Netzwerkfehler beim Upload“ heißt fast immer: der Browser darf nicht
        direkt zu R2 hochladen, weil die CORS-Regel am Bucket fehlt. Ein Klick
        setzt sie.
      </p>
      <div className="row">
        <button
          className="btn btn-primary btn-sm"
          type="button"
          onClick={run}
          disabled={state === 'läuft'}
        >
          {state === 'läuft'
            ? 'Wird gesetzt …'
            : state === 'fertig'
              ? 'Noch einmal setzen'
              : 'CORS setzen'}
        </button>
        {message ? (
          <span className={state === 'fertig' ? 'ok' : 'error'}>{message}</span>
        ) : null}
      </div>
      <p className="hint" style={{ marginTop: 10 }}>
        Klappt es nicht (Fehler 403), braucht das API-Token die Berechtigung
        „Admin Read &amp; Write“ – oder du setzt die Regel im Cloudflare-Dashboard
        unter Bucket → Settings → CORS Policy.
      </p>
    </div>
  )
}
