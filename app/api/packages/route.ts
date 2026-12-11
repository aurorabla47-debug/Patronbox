import { NextResponse } from 'next/server'
import { hashPassword, isOwner, newId, newToken } from '@/lib/auth'
import { readDb, updateDb } from '@/lib/db'
import { normalizeExpiry, oneMonthFromNow } from '@/lib/format'
import { storageConfigured } from '@/lib/r2'
import { isDemo } from '@/lib/store'
import type { Package } from '@/lib/types'

export const dynamic = 'force-dynamic'

/** Legt ein Paket an: ein Link, mehrere Alben, eine Abo-Stufe. */
export async function POST(req: Request) {
  if (!isOwner()) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }
  if (!storageConfigured()) {
    return NextResponse.json({ error: 'Speicher nicht verbunden.' }, { status: 503 })
  }
  if (isDemo()) {
    return NextResponse.json(
      { error: 'Demo-Modus: Pakete lassen sich nicht anlegen.' },
      { status: 403 },
    )
  }

  let body: Record<string, unknown> = {}
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    body = {}
  }

  const name =
    typeof body.name === 'string' && body.name.trim()
      ? body.name.trim().slice(0, 90)
      : 'Neues Paket'
  const password = typeof body.password === 'string' ? body.password : ''
  if (password && password.length < 4) {
    return NextResponse.json(
      { error: 'Ein Passwort braucht mindestens 4 Zeichen.' },
      { status: 400 },
    )
  }

  const db = await readDb()
  const known = new Set(db.albums.map((album) => album.id))
  const albumIds = Array.isArray(body.albumIds)
    ? body.albumIds.filter(
        (id): id is string => typeof id === 'string' && known.has(id),
      )
    : []

  const pkg: Package = {
    id: newId(),
    name,
    tier:
      typeof body.tier === 'string' && body.tier.trim()
        ? body.tier.trim().slice(0, 30)
        : null,
    createdAt: new Date().toISOString(),
    shareToken: newToken(),
    passwordHash: password ? hashPassword(password) : null,
    expiresAt: normalizeExpiry(body.expiresAt) ?? oneMonthFromNow(),
    albumIds,
  }

  await updateDb((data) => {
    data.packages.push(pkg)
  })

  return NextResponse.json({ id: pkg.id, shareToken: pkg.shareToken })
}
