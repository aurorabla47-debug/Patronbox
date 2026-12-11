import { NextResponse } from 'next/server'
import {
  albumCookie,
  packageCookie,
  verifyPassword,
} from '@/lib/auth'
import { findAlbumByToken, isExpired } from '@/lib/db'
import { rateLimit } from '@/lib/ratelimit'
import { loadDb } from '@/lib/store'

export const dynamic = 'force-dynamic'

/** Gilt für Alben-Links und für Paket-Links. */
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
  const password = typeof body.password === 'string' ? body.password : ''

  const db = await loadDb()
  const found = findAlbumByToken(db, params.token)
  if (found) {
    if (isExpired(found)) {
      return NextResponse.json(
        { error: 'Dieser Link ist abgelaufen.' },
        { status: 410 },
      )
    }
    if (!verifyPassword(password, found.passwordHash)) {
      return NextResponse.json(
        { error: 'Passwort stimmt nicht.' },
        { status: 401 },
      )
    }
    const res = NextResponse.json({ ok: true })
    if (found.passwordHash) {
      res.cookies.set(
        albumCookie.name(found.id),
        albumCookie.value(found),
        albumCookie.options,
      )
    }
    return res
  }

  const pkg = db.packages.find((entry) => entry.shareToken === params.token)
  if (!pkg) {
    return NextResponse.json(
      { error: 'Dieser Link ist ungültig.' },
      { status: 404 },
    )
  }
  if (isExpired(pkg)) {
    return NextResponse.json(
      { error: 'Dieser Link ist abgelaufen.' },
      { status: 410 },
    )
  }
  if (!verifyPassword(password, pkg.passwordHash)) {
    return NextResponse.json(
      { error: 'Passwort stimmt nicht.' },
      { status: 401 },
    )
  }

  const res = NextResponse.json({ ok: true })
  if (pkg.passwordHash) {
    res.cookies.set(
      packageCookie.name(pkg.id),
      packageCookie.value(pkg),
      packageCookie.options,
    )
  }
  return res
}
