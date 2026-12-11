'use client'

import { useState } from 'react'

type Step = {
  name: string
  ok: boolean
  status?: number
  detail?: string
  ms?: number
}

export default function SetupCheck() {
  const [steps, setSteps] = useState<Step[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run() {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/setup/check')
      const data = (await res.json().catch(() => ({}))) as {
        steps?: Step[]
        error?: string
      }
      if (!res.ok) {
        setError(data.error ?? `Fehler ${res.status}`)
        setSteps(null)
        return
      }
      setSteps(data.steps ?? [])
    } catch {
      setError('Keine Verbindung.')
      setSteps(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card section">
      <div className="section-title" style={{ marginBottom: 8 }}>
        Verbindung prüfen
      </div>
      <p className="hint" style={{ marginBottom: 12 }}>
        Zeigt Schritt für Schritt, ob der Bucket lesen, schreiben und löschen
        darf – nützlich, wenn „Album konnte nicht angelegt werden“ erscheint.
      </p>
      <button
        className="btn btn-primary btn-sm"
        type="button"
        onClick={run}
        disabled={busy}
      >
        {busy ? 'Wird geprüft …' : 'Jetzt prüfen'}
      </button>

      {error ? (
        <p className="error" style={{ marginTop: 12 }}>
          {error}
        </p>
      ) : null}

      {steps ? (
        <div className="stack" style={{ gap: 8, marginTop: 14 }}>
          {steps.map((step) => (
            <div key={step.name}>
              <div className="row" style={{ gap: 8 }}>
                <span className={step.ok ? 'ok' : 'error'}>
                  {step.ok ? '✓' : '✕'}
                </span>
                <span className="small">{step.name}</span>
                {step.status ? (
                  <span className="hint">HTTP {step.status}</span>
                ) : null}
                {typeof step.ms === 'number' ? (
                  <span className="hint">{step.ms} ms</span>
                ) : null}
              </div>
              {step.detail ? <p className="hint">{step.detail}</p> : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
