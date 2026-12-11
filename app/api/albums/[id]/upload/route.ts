import { NextResponse } from 'next/server'
import { isOwner, newId } from '@/lib/auth'
import { updateDb } from '@/lib/db'
import { kindFor, safeName } from '@/lib/format'
import { presignPut, storageConfigured } from '@/lib/r2'
import { isDemo } from '@/lib/store'
import type { MediaItem } from '@/lib/types'

export const dynamic = 'force-dynamic'

const MAX_SIZE = 2 * 1024 * 1024 * 1024 // 2 GB pro Datei

/**
 * Trägt die Datei ein und gibt die signierte Upload-Adresse zurück – ein
 * Schritt, damit ein Fehler sofort sichtbar ist und kein Upload verpufft.
 */
export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  if (!isOwner()) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }
  if (!storageConfigured()) {
    return NextResponse.json({ error: 'Speicher nicht verbunden.' }, { status: 503 })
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
    return NextResponse.json({ error: 'Ungültige Anfrage.' }, { status: 400 })
  }

  const name = safeName(typeof body.name === 'string' ? body.name : 'datei')
  const contentType =
    typeof body.contentType === 'string' && body.contentType
      ? body.contentType
      : 'application/octet-stream'
  const size = typeof body.size === 'number' ? body.size : 0
  const wantedCategory =
    typeof body.categoryId === 'string' ? body.categoryId : null

  if (size > MAX_SIZE) {
    return NextResponse.json(
      { error: 'Diese Datei ist größer als 2 GB.' },
      { status: 413 },
    )
  }

  const itemId = newId()
  const key = `alben/${params.id}/${itemId}-${name}`

  const item: MediaItem = {
    id: itemId,
    key,
    name,
    kind: kindFor(contentType, name),
    contentType,
    size,
    createdAt: new Date().toISOString(),
    categoryId: null,
  }

  let created = false
  try {
    created = await updateDb((db) => {
      const album = db.albums.find((entry) => entry.id === params.id)
      if (!album) return false
      if (
        wantedCategory &&
        album.categories.some((entry) => entry.id === wantedCategory)
      ) {
        item.categoryId = wantedCategory
      }
      album.items.unshift(item)
      return true
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unbekannter Fehler'
    return NextResponse.json(
      { error: `Datenbank konnte nicht geschrieben werden (${message}).` },
      { status: 502 },
    )
  }

  if (!created) {
    return NextResponse.json(
      { error: 'Album nicht gefunden – bitte Seite neu laden.' },
      { status: 404 },
    )
  }

  let uploadUrl: string
  try {
    uploadUrl = await presignPut(key)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unbekannter Fehler'
    return NextResponse.json(
      { error: `Upload-Adresse fehlgeschlagen (${message}).` },
      { status: 502 },
    )
  }

  return NextResponse.json({ itemId, key, uploadUrl })
}
