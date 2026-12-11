import { NextResponse } from 'next/server'
import { hashPassword, isOwner, newToken } from '@/lib/auth'
import { updateDb } from '@/lib/db'
import { normalizeExpiry, oneMonthFromNow } from '@/lib/format'
import { deleteObject, storageConfigured } from '@/lib/r2'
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
    const album = db.albums.find((entry) => entry.id === params.id)
    if (!album) return null
    if (typeof body.title === 'string' && body.title.trim()) {
      album.title = body.title.trim().slice(0, 90)
    }
    if (typeof body.description === 'string') {
      album.description = body.description.trim().slice(0, 600)
    }
    if (body.tier === null || typeof body.tier === 'string') {
      const tier = typeof body.tier === 'string' ? body.tier.trim().slice(0, 30) : ''
      album.tier = tier || null
    }
    if (body.clearPassword === true) {
      album.passwordHash = null
    } else if (newPassword) {
      album.passwordHash = hashPassword(newPassword)
    }
    if ('expiresAt' in body) {
      album.expiresAt = normalizeExpiry(body.expiresAt)
    }
    if (body.extendMonth === true) {
      album.expiresAt = oneMonthFromNow()
    }
    if (typeof body.allowDownload === 'boolean') {
      album.allowDownload = body.allowDownload
    }
    if (typeof body.tipEnabled === 'boolean') {
      album.tipEnabled = body.tipEnabled
    }
    if (body.regenerateToken === true) {
      album.shareToken = newToken()
      album.expiresAt = oneMonthFromNow()
    }
    return {
      id: album.id,
      shareToken: album.shareToken,
      hasPassword: Boolean(album.passwordHash),
      expiresAt: album.expiresAt,
    }
  })

  if (!result) {
    return NextResponse.json({ error: 'Album nicht gefunden.' }, { status: 404 })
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

  const keys = await updateDb((db) => {
    const album = db.albums.find((entry) => entry.id === params.id)
    if (!album) return [] as string[]
    db.albums = db.albums.filter((entry) => entry.id !== params.id)
    return album.items.map((item) => item.key)
  })

  if (storageConfigured()) {
    await Promise.all(
      keys.map((key) =>
        deleteObject(key).catch(() => {
          /* verwaiste Datei ist verkraftbar */
        }),
      ),
    )
  }

  return NextResponse.json({ ok: true })
}
