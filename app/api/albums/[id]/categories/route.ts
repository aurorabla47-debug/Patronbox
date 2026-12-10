import { NextResponse } from 'next/server'
import { isOwner, newId } from '@/lib/auth'
import { updateDb } from '@/lib/db'
import { isDemo } from '@/lib/store'
import type { Category } from '@/lib/types'

export const dynamic = 'force-dynamic'

const DEMO_ERROR = 'Demo-Modus: Kategorien lassen sich nicht ändern.'

/** Legt eine Kategorie in einem Album an. */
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
    body = {}
  }

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 40) : ''
  if (!name) {
    return NextResponse.json(
      { error: 'Bitte einen Namen eingeben.' },
      { status: 400 },
    )
  }

  const category: Category = { id: newId(), name }

  const result = await updateDb((db) => {
    const album = db.albums.find((entry) => entry.id === params.id)
    if (!album) return { ok: false, status: 404, error: 'Album nicht gefunden.' }
    if (
      album.categories.some(
        (entry) => entry.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      return { ok: false, status: 400, error: 'Diese Kategorie gibt es schon.' }
    }
    album.categories.push(category)
    return { ok: true, status: 200, error: '' }
  })

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }
  return NextResponse.json({ category })
}

/** Löscht eine Kategorie; ihre Dateien bleiben, nur ohne Kategorie. */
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

  const categoryId = new URL(req.url).searchParams.get('category') ?? ''
  if (!categoryId) {
    return NextResponse.json(
      { error: 'Keine Kategorie angegeben.' },
      { status: 400 },
    )
  }

  const found = await updateDb((db) => {
    const album = db.albums.find((entry) => entry.id === params.id)
    if (!album) return false
    album.categories = album.categories.filter(
      (entry) => entry.id !== categoryId,
    )
    album.items = album.items.map((item) =>
      item.categoryId === categoryId ? { ...item, categoryId: null } : item,
    )
    return true
  })

  if (!found) {
    return NextResponse.json({ error: 'Album nicht gefunden.' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
