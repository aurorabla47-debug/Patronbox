'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { apiError, readApi } from '@/lib/response'

export default function TipSettings({
  tipUrl,
  demo,
}: {
  tipUrl: string | null
  demo: boolean
}) {
  const router = useRouter()
  const [value, setValue] = useState(tipUrl ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{
    tone: 'ok' | 'error'
    text: string
  } | null>(null)

  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ tipUrl: value }),
      })
      const answer = await readApi<{ tipUrl?: string | null; error?: string }>(
        res,
      )
      if (!answer.ok) {
        setMessage({
          tone: 'error',
          text: apiError(answer, 'Konnte nicht gespeichert werden.'),
        })
        return
      }
      setValue(answer.data?.tipUrl ?? '')
      setMessage({ tone: 'ok', text: 'Gespeichert – jetzt in der Galerie neu laden.' })
      router.refresh()
    } catch {
      setMessage({ tone: 'error', text: 'Keine Verbindung.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card card-tight" onSubmit={save}>
      <div className="section-title" style={{ marginBottom: 8 }}>
        Trinkgeld
      </div>
      <p className="hint" style={{ marginBottom: 12 }}>
        Dein PayPal.Me-Link – darunter erscheinen in jedem Album „Trinkgeld“ und
        die Beträge 3 €, 5 € und 10 €.
      </p>
      <div className="row" style={{ gap: 8 }}>
        <input
          className="input"
          style={{ flex: 1, minWidth: 180 }}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="https://paypal.me/toooons"
          disabled={demo}
        />
        <button
          className="btn btn-sm btn-primary"
          type="submit"
          disabled={busy || demo}
        >
          {busy ? 'Speichert …' : 'Speichern'}
        </button>
      </div>
      {message ? (
        <p
          className={message.tone === 'ok' ? 'ok' : 'error'}
          style={{ marginTop: 10 }}
        >
          {message.text}
        </p>
      ) : null}
    </form>
  )
}
