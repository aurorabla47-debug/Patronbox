import { NextResponse } from 'next/server'
import { isOwner } from '@/lib/auth'
import { getBucketCors, setBucketCors, storageConfigured } from '@/lib/r2'
import { isDemo } from '@/lib/store'

export const dynamic = 'force-dynamic'

/** Zeigt die CORS-Regel am Bucket. */
export async function GET() {
  if (!isOwner()) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }
  if (!storageConfigured()) {
    return NextResponse.json(
      { error: 'Speicher nicht verbunden.' },
      { status: 503 },
    )
  }
  try {
    const xml = await getBucketCors()
    return NextResponse.json({ ok: true, xml })
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'CORS konnte nicht gelesen werden.',
      },
      { status: 502 },
    )
  }
}

/** Setzt die CORS-Regel am Bucket, damit der Browser direkt hochladen darf. */
export async function POST() {
  if (!isOwner()) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }
  if (!storageConfigured()) {
    return NextResponse.json(
      { error: 'Speicher nicht verbunden.' },
      { status: 503 },
    )
  }
  if (isDemo()) {
    return NextResponse.json(
      { error: 'Demo-Modus: Speicher ist nicht verbunden.' },
      { status: 403 },
    )
  }
  try {
    await setBucketCors()
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'CORS konnte nicht gesetzt werden.',
      },
      { status: 502 },
    )
  }
}
