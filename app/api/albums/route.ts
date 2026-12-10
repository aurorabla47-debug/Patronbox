import { NextResponse } from 'next/server'
import { hashPassword, isOwner, newId, newToken } from '@/lib/auth'
import { readDb, updateDb } from '@/lib/db'
import { normalizeExpiry, oneMonthFromNow } from '@/lib/format'
import { storageConfigured } from '@/lib/r2'
import { isDemo } from '@/lib/store'
import type { Album } from '@/lib/types'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!isOwner()) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }
  if (!storageConfigured()) {
    return NextResponse.json({ error: 'Speicher nicht verbunden.' }, { status: 503 })
  }
  const db = await readDb()
  return NextResponse.json({ albums: db.albums.map(({ items, passwordHash, ...rest }) => ({ ...rest, count: items.length, hasPassword: Boolean(passwordHash) })) })
}

export async function POST(req: Request) {
  if (!isOwner()) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }
  if (!storageConfigured()) {
    return NextResponse.json({ error: 'Speicher nicht verbunden.' }, { status: 503 })
  }
  if (isDemo()) {
    return NextResponse.json(
      { error: 'Demo-Modus: Alben lassen sich nicht anlegen.' },
      { status: 403 },
    )
  }
  let body: Record<string, unknown> = {}
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    body = {}
  }
  const title =
    typeof body.title === 'string' && body.title.trim()
      ? body.title.trim().slice(0, 90)
      : 'Unbenanntes Album'
  const description =
    typeof body.description === 'string' ? body.description.trim().slice(0, 600) : ''
  const password = typeof body.password === 'string' ? body.password : ''

  if (password && password.length < 4) {
    return NextResponse.json(
      { error: 'Ein Passwort braucht mindestens 4 Zeichen.' },
      { status: 400 },
    )
  }

  const album: Album = {
    id: newId(),
    title,
    description,
    createdAt: new Date().toISOString(),
    shareToken: newToken(),
    passwordHash: password ? hashPassword(password) : null,
    expiresAt: normalizeExpiry(body.expiresAt) ?? oneMonthFromNow(),
    allowDownload: body.allowDownload === true,
    categories: [],
    items: [],
  }

  await updateDb((db) => {
    db.albums.push(album)
  })

  return NextResponse.json({ id: album.id, shareToken: album.shareToken })
}
