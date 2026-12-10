import { NextResponse } from 'next/server'
import {
  checkOwnerPassword,
  ownerCookie,
  ownerSessionValue,
} from '@/lib/auth'
import { rateLimit } from '@/lib/ratelimit'

export async function POST(req: Request) {
  if (!rateLimit('login', 20)) {
    return NextResponse.json(
      { error: 'Zu viele Versuche. Bitte kurz warten.' },
      { status: 429 },
    )
  }
  let body: { password?: unknown } = {}
  try {
    body = (await req.json()) as { password?: unknown }
  } catch {
    return NextResponse.json({ error: 'Ungültige Anfrage.' }, { status: 400 })
  }
  const password = typeof body.password === 'string' ? body.password : ''
  if (!checkOwnerPassword(password)) {
    return NextResponse.json({ error: 'Passwort stimmt nicht.' }, { status: 401 })
  }
  const res = NextResponse.json({ ok: true })
  res.cookies.set(ownerCookie.name, ownerSessionValue(), ownerCookie.options)
  return res
}
