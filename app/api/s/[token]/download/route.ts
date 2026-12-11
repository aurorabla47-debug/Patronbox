import { hasAlbumAccess, hasPackageAccess } from '@/lib/auth'
import { findAlbumByToken, isExpired } from '@/lib/db'
import { getObject, storageConfigured } from '@/lib/r2'
import { loadDb } from '@/lib/store'
import type { Album, Package } from '@/lib/types'

export const dynamic = 'force-dynamic'

/** Dateien behalten keinen Originalnamen – gespeichert wird z. B. toooons-herbst-3f2a.jpg. */
function neutralName(
  album: Album,
  item: { id: string; name: string; contentType: string },
): string {
  const slug =
    album.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24) || 'album'
  const fromName = item.name.includes('.')
    ? (item.name.split('.').pop() ?? '').toLowerCase()
    : ''
  const fromType = item.contentType.split('/').pop()?.split('+')[0] ?? ''
  const ext = /^[a-z0-9]{1,5}$/.test(fromName)
    ? fromName
    : /^[a-z0-9]{1,5}$/.test(fromType)
      ? fromType
      : 'jpg'
  return `toooons-${slug}-${item.id.slice(0, 4)}.${ext}`
}

/** Liefert eine Datei als Download aus – Album-Link oder Paket-Link. */
export async function GET(
  req: Request,
  { params }: { params: { token: string } },
) {
  if (!storageConfigured()) {
    return new Response('Speicher nicht verbunden.', { status: 503 })
  }

  const itemId = new URL(req.url).searchParams.get('item') ?? ''
  const db = await loadDb()

  let albums: Album[] = []
  let locked: { album?: Album; pkg?: Package } = {}

  const album = findAlbumByToken(db, params.token)
  if (album) {
    albums = [album]
    locked = { album }
  } else {
    const pkg = db.packages.find((entry) => entry.shareToken === params.token)
    if (!pkg) return new Response('Nicht verfügbar.', { status: 404 })
    albums = db.albums.filter((entry) => pkg.albumIds.includes(entry.id))
    locked = { pkg }
  }

  const owner = locked.album ?? locked.pkg
  if (!owner || isExpired(owner)) {
    return new Response('Nicht verfügbar.', { status: 404 })
  }
  if (locked.album && locked.album.passwordHash && !hasAlbumAccess(locked.album)) {
    return new Response('Dieses Album ist geschützt.', { status: 403 })
  }
  if (locked.pkg && locked.pkg.passwordHash && !hasPackageAccess(locked.pkg)) {
    return new Response('Dieses Paket ist geschützt.', { status: 403 })
  }

  const foundAlbum = albums.find((entry) =>
    entry.items.some((item) => item.id === itemId),
  )
  const item = foundAlbum?.items.find((entry) => entry.id === itemId)
  if (!foundAlbum || !item) {
    return new Response('Datei nicht gefunden.', { status: 404 })
  }
  if (!foundAlbum.allowDownload) {
    return new Response('Downloads sind für dieses Album deaktiviert.', {
      status: 403,
    })
  }

  const upstream = await getObject(item.key)
  if (!upstream.ok || !upstream.body) {
    return new Response('Datei nicht gefunden.', { status: 404 })
  }

  const headers: Record<string, string> = {
    'content-type': upstream.headers.get('content-type') ?? item.contentType,
    'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(
      neutralName(foundAlbum, item),
    )}`,
    'cache-control': 'private, no-store',
  }
  const length = upstream.headers.get('content-length')
  if (length) headers['content-length'] = length

  return new Response(upstream.body, { headers })
}
