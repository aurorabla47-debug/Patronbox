import { NextResponse } from 'next/server'
import { hashPassword, isOwner, newToken } from '@/lib/auth'
import { updateDb } from '@/lib/db'
import { normalizeExpiry, oneMonthFromNow } from '@/lib/format'
import { isDemo } from '@/lib/store'

export const dynamic = 'force-dynamic'

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } },
) {
  if (!isOwner()) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }
  if (isDemo()) {
    return NextResponse.json(
      { error: 'Demo-Modus: Änderungen sind ausgeschaltet.' },
      { status: 403 },
    )
  }

  let body: Record<string, unknown> = {}
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    body = {}
  }

  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''
  if (newPassword && newPassword.length < 4) {
    return NextResponse.json(
      { error: 'Ein Passwort braucht mindestens 4 Zeichen.' },
      { status: 400 },
    )
  }

  const result = await updateDb((db) => {
    const pkg = db.packages.find((entry) => entry.id === params.id)
    if (!pkg) return null

    if (typeof body.name === 'string' && body.name.trim()) {
      pkg.name = body.name.trim().slice(0, 90)
    }
    if (body.tier === null || typeof body.tier === 'string') {
      const tier = typeof body.tier === 'string' ? body.tier.trim() : ''
      pkg.tier = tier.slice(0, 30) || null
    }
    if (Array.isArray(body.albumIds)) {
      const known = new Set(db.albums.map((album) => album.id))
      pkg.albumIds = body.albumIds.filter(
        (id): id is string => typeof id === 'string' && known.has(id),
      )
    }
    if (body.clearPassword === true) {
      pkg.passwordHash = null
    } else if (newPassword) {
      pkg.passwordHash = hashPassword(newPassword)
    }
    if ('expiresAt' in body) {
      pkg.expiresAt = normalizeExpiry(body.expiresAt)
    }
    if (body.extendMonth === true) {
      pkg.expiresAt = oneMonthFromNow()
    }
    if (body.regenerateToken === true) {
      pkg.shareToken = newToken()
      pkg.expiresAt = oneMonthFromNow()
    }
    return { id: pkg.id, shareToken: pkg.shareToken }
  })

  if (!result) {
    return NextResponse.json({ error: 'Paket nicht gefunden.' }, { status: 404 })
  }
  return NextResponse.json(result)
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } },
) {
  if (!isOwner()) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }
  if (isDemo()) {
    return NextResponse.json(
      { error: 'Demo-Modus: Löschen ist ausgeschaltet.' },
      { status: 403 },
    )
  }

  const removed = await updateDb((db) => {
    const before = db.packages.length
    db.packages = db.packages.filter((entry) => entry.id !== params.id)
    return db.packages.length < before
  })

  if (!removed) {
    return NextResponse.json({ error: 'Paket nicht gefunden.' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
