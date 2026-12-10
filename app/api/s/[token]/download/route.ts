import { hasAlbumAccess } from '@/lib/auth'
import { findAlbumByToken, isExpired } from '@/lib/db'
import { getObject, storageConfigured } from '@/lib/r2'
import { loadDb } from '@/lib/store'

export const dynamic = 'force-dynamic'

/** Liefert die Datei als Download aus – nur wenn das Album es erlaubt. */
export async function GET(
  req: Request,
  { params }: { params: { token: string } },
) {
  if (!storageConfigured()) {
    return new Response('Speicher nicht verbunden.', { status: 503 })
  }

  const itemId = new URL(req.url).searchParams.get('item') ?? ''
  const db = await loadDb()
  const album = findAlbumByToken(db, params.token)

  if (!album || isExpired(album)) {
    return new Response('Nicht verfügbar.', { status: 404 })
  }
  if (album.passwordHash && !hasAlbumAccess(album)) {
    return new Response('Dieses Album ist geschützt.', { status: 403 })
  }
  if (!album.allowDownload) {
    return new Response('Downloads sind für dieses Album deaktiviert.', {
      status: 403,
    })
  }

  const item = album.items.find((entry) => entry.id === itemId)
  if (!item) {
    return new Response('Datei nicht gefunden.', { status: 404 })
  }

  const upstream = await getObject(item.key)
  if (!upstream.ok || !upstream.body) {
    return new Response('Datei nicht gefunden.', { status: 404 })
  }

  const headers: Record<string, string> = {
    'content-type': upstream.headers.get('content-type') ?? item.contentType,
    'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(item.name)}`,
    'cache-control': 'private, no-store',
  }
  const length = upstream.headers.get('content-length')
  if (length) headers['content-length'] = length

  return new Response(upstream.body, { headers })
}
