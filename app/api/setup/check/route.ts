import { NextResponse } from 'next/server'
import { isOwner, newId } from '@/lib/auth'
import { readDb, updateDb } from '@/lib/db'
import { deleteObject, getObject, putObject, storageConfigured } from '@/lib/r2'
import { isDemo } from '@/lib/store'

export const dynamic = 'force-dynamic'

type Step = {
  name: string
  ok: boolean
  status?: number
  detail?: string
  ms?: number
}

async function timed(
  name: string,
  run: () => Promise<{ ok: boolean; status?: number; detail?: string }>,
): Promise<Step> {
  const start = Date.now()
  try {
    const result = await run()
    return { name, ...result, ms: Date.now() - start }
  } catch (error) {
    return {
      name,
      ok: false,
      detail: error instanceof Error ? error.message : 'Unbekannter Fehler',
      ms: Date.now() - start,
    }
  }
}

/** Prüft der Reihe nach, ob der Bucket lesen, schreiben und löschen darf. */
export async function GET() {
  if (!isOwner()) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }

  const steps: Step[] = [
    {
      name: 'Schlüssel gesetzt',
      ok: storageConfigured(),
      detail: storageConfigured()
        ? undefined
        : 'R2_ACCESS_KEY_ID und R2_SECRET_ACCESS_KEY fehlen',
    },
  ]

  if (!storageConfigured()) {
    return NextResponse.json({ steps, demo: isDemo() })
  }

  steps.push(
    await timed('Datenbank lesen', async () => {
      const res = await getObject('datenbank.json')
      const allowed = res.ok || res.status === 404
      return {
        ok: allowed,
        status: res.status,
        detail: allowed ? undefined : (await res.text()).slice(0, 200),
      }
    }),
  )

  const testKey = `pruefung/${newId()}.txt`
  steps.push(
    await timed('Datei in den Bucket schreiben', async () => {
      await putObject(testKey, 'hallo', 'text/plain')
      await deleteObject(testKey).catch(() => undefined)
      return { ok: true }
    }),
  )

  steps.push(
    await timed('Datenbank schreiben', async () => {
      const before = await readDb()
      await updateDb(() => undefined)
      return {
        ok: true,
        detail: `${before.albums.length} Alben, ${before.packages.length} Pakete`,
      }
    }),
  )

  return NextResponse.json({ steps, demo: isDemo() })
}
