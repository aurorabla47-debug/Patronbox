import { NextResponse } from 'next/server'
import { isOwner, newId } from '@/lib/auth'
import { readDb } from '@/lib/db'
import { safeName } from '@/lib/format'
import { presignPut, storageConfigured } from '@/lib/r2'

export const dynamic = 'force-dynamic'

const MAX_SIZE = 2 * 1024 * 1024 * 1024 // 2 GB pro Datei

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

  let body: Record<string, unknown> = {}
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Ungültige Anfrage.' }, { status: 400 })
  }

  const db = await readDb()
  const album = db.albums.find((entry) => entry.id === params.id)
  if (!album) {
    return NextResponse.json({ error: 'Album nicht gefunden.' }, { status: 404 })
  }

  const name = safeName(typeof body.name === 'string' ? body.name : 'datei')
  const contentType =
    typeof body.contentType === 'string' && body.contentType
      ? body.contentType
      : 'application/octet-stream'
  const size = typeof body.size === 'number' ? body.size : 0

  if (size > MAX_SIZE) {
    return NextResponse.json(
      { error: 'Diese Datei ist größer als 2 GB.' },
      { status: 413 },
    )
  }

  const itemId = newId()
  const key = `alben/${album.id}/${itemId}-${name}`
  const uploadUrl = await presignPut(key)

  return NextResponse.json({ itemId, key, uploadUrl })
}
