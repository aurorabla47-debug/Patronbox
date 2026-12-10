import { NextResponse } from 'next/server'
import { isOwner } from '@/lib/auth'
import { updateDb } from '@/lib/db'
import { kindFor, safeName } from '@/lib/format'
import { deleteObject, storageConfigured } from '@/lib/r2'
import { isDemo } from '@/lib/store'
import type { MediaItem } from '@/lib/types'

export const dynamic = 'force-dynamic'

const DEMO_ERROR = 'Demo-Modus: Dateien lassen sich nicht ändern.'

/** Trägt eine Datei ein, die der Browser gerade direkt zu R2 hochgeladen hat. */
export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  if (!isOwner()) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }
  if (isDemo()) {
    return NextResponse.json({ error: DEMO_ERROR }, { status: 403 })
  }

  let body: Record<string, unknown> = {}
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Ungültige Anfrage.' }, { status: 400 })
  }

  const itemId = typeof body.itemId === 'string' ? body.itemId : ''
  const key = typeof body.key === 'string' ? body.key : ''
  if (!itemId || !key.startsWith(`alben/${params.id}/`)) {
    return NextResponse.json({ error: 'Ungültige Datei.' }, { status: 400 })
  }

  const name = safeName(typeof body.name === 'string' ? body.name : 'datei')
  const contentType =
    typeof body.contentType === 'string' && body.contentType
      ? body.contentType
      : 'application/octet-stream'
  const size = typeof body.size === 'number' ? body.size : 0
  const wantedCategory =
    typeof body.categoryId === 'string' ? body.categoryId : null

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

  const found = await updateDb((db) => {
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

  if (!found) {
    return NextResponse.json({ error: 'Album nicht gefunden.' }, { status: 404 })
  }
  return NextResponse.json({ item })
}

/** Sortiert eine Datei in eine Kategorie – oder zurück zu „ohne Kategorie“. */
export async function PATCH(
  req: Request,
  { params }: { params: { id: string } },
) {
  if (!isOwner()) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }
  if (isDemo()) {
    return NextResponse.json({ error: DEMO_ERROR }, { status: 403 })
  }

  let body: Record<string, unknown> = {}
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Ungültige Anfrage.' }, { status: 400 })
  }

  const itemId = typeof body.itemId === 'string' ? body.itemId : ''
  const categoryId =
    body.categoryId === null
      ? null
      : typeof body.categoryId === 'string'
        ? body.categoryId
        : undefined

  if (!itemId || categoryId === undefined) {
    return NextResponse.json(
      { error: 'Datei und Kategorie fehlen.' },
      { status: 400 },
    )
  }

  const found = await updateDb((db) => {
    const album = db.albums.find((entry) => entry.id === params.id)
    if (!album) return false
    if (
      categoryId &&
      !album.categories.some((entry) => entry.id === categoryId)
    ) {
      return false
    }
    const item = album.items.find((entry) => entry.id === itemId)
    if (!item) return false
    item.categoryId = categoryId
    return true
  })

  if (!found) {
    return NextResponse.json(
      { error: 'Album, Kategorie oder Datei nicht gefunden.' },
      { status: 404 },
    )
  }
  return NextResponse.json({ ok: true })
}

/** Löscht eine Datei aus dem Album und aus dem Speicher. */
export async function DELETE(
  req: Request,
  { params }: { params: { id: string } },
) {
  if (!isOwner()) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }
  if (isDemo()) {
    return NextResponse.json({ error: DEMO_ERROR }, { status: 403 })
  }

  const itemId = new URL(req.url).searchParams.get('item') ?? ''
  if (!itemId) {
    return NextResponse.json({ error: 'Keine Datei angegeben.' }, { status: 400 })
  }

  const key = await updateDb((db) => {
    const album = db.albums.find((entry) => entry.id === params.id)
    if (!album) return null
    const item = album.items.find((entry) => entry.id === itemId)
    if (!item) return null
    album.items = album.items.filter((entry) => entry.id !== itemId)
    return item.key
  })

  if (key && storageConfigured()) {
    await deleteObject(key).catch(() => {
      /* verwaiste Datei ist verkraftbar */
    })
  }

  return NextResponse.json({ ok: true })
}
