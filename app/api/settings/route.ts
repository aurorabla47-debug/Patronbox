import { NextResponse } from 'next/server'
import { isOwner } from '@/lib/auth'
import { updateDb } from '@/lib/db'
import { isDemo } from '@/lib/store'
import { normalizeTipUrl } from '@/lib/tip'

export const dynamic = 'force-dynamic'

/** Trinkgeld-Link direkt in der App speichern – ohne neu zu veröffentlichen. */
export async function PATCH(req: Request) {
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

  if (!('tipUrl' in body)) {
    return NextResponse.json(
      { error: 'Kein Trinkgeld-Link angegeben.' },
      { status: 400 },
    )
  }

  const tipUrl = normalizeTipUrl(
    typeof body.tipUrl === 'string' ? body.tipUrl : null,
  )

  try {
    await updateDb((db) => {
      db.settings = { ...db.settings, tipUrl }
    })
  } catch (error) {
    return NextResponse.json(
      {
        error: `Datenbank konnte nicht geschrieben werden: ${
          error instanceof Error ? error.message : 'Unbekannter Fehler'
        }`,
      },
      { status: 502 },
    )
  }

  return NextResponse.json({ tipUrl })
}
