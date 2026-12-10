import { NextResponse } from 'next/server'
import { albumCookie, verifyPassword } from '@/lib/auth'
import { findAlbumByToken, isExpired } from '@/lib/db'
import { rateLimit } from '@/lib/ratelimit'
import { loadDb } from '@/lib/store'

export const dynamic = 'force-dynamic'

export async function POST(
  req: Request,
  { params }: { params: { token: string } },
) {
  if (!rateLimit(`unlock:${params.token}`, 12)) {
    return NextResponse.json(
      { error: 'Zu viele Versuche. Bitte in ein paar Minuten erneut.' },
      { status: 429 },
    )
  }

  let body: { password?: unknown } = {}
  try {
    body = (await req.json()) as { password?: unknown }
  } catch {
    body = {}
  }

  const db = await loadDb()
  const album = findAlbumByToken(db, params.token)
  if (!album) {
    return NextResponse.json({ error: 'Dieser Link ist ungültig.' }, { status: 404 })
  }
  if (isExpired(album)) {
    return NextResponse.json({ error: 'Dieser Link ist abgelaufen.' }, { status: 410 })
  }

  const password = typeof body.password === 'string' ? body.password : ''
  if (!verifyPassword(password, album.passwordHash)) {
    return NextResponse.json({ error: 'Passwort stimmt nicht.' }, { status: 401 })
  }

  const res = NextResponse.json({ ok: true })
  if (album.passwordHash) {
    res.cookies.set(
      albumCookie.name(album.id),
      albumCookie.value(album),
      albumCookie.options,
    )
  }
  return res
}
