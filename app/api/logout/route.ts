import { NextResponse } from 'next/server'
import { ownerCookie } from '@/lib/auth'

export async function POST() {
  const res = NextResponse.json({ ok: true })
  res.cookies.set(ownerCookie.name, '', {
    ...ownerCookie.options,
    maxAge: 0,
  })
  return res
}
