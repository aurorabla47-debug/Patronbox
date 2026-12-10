'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function LogoutButton() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function logout() {
    setBusy(true)
    await fetch('/api/logout', { method: 'POST' })
    setBusy(false)
    router.refresh()
  }

  return (
    <button className="btn-link" onClick={logout} disabled={busy} type="button">
      {busy ? 'Abmelden …' : 'Abmelden'}
    </button>
  )
}
