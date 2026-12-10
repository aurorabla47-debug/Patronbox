import { getObject, putObject } from './r2'
import type { Album, Category, Db, MediaItem } from './types'

const DB_KEY = 'datenbank.json'

type StoredItem = Omit<MediaItem, 'categoryId'> & { categoryId?: string | null }
type StoredAlbum = Omit<Album, 'categories' | 'items'> & {
  categories?: Category[]
  items?: StoredItem[]
}

function emptyDb(): Db {
  return { version: 1, updatedAt: new Date().toISOString(), albums: [] }
}

/** Ältere Datenbanken kennen noch keine Kategorien. */
function normalizeAlbum(album: StoredAlbum): Album {
  return {
    ...album,
    categories: Array.isArray(album.categories) ? album.categories : [],
    items: (album.items ?? []).map((item) => ({
      ...item,
      categoryId: item.categoryId ?? null,
    })),
  }
}

export async function readDb(): Promise<Db> {
  const res = await getObject(DB_KEY)
  if (res.status === 404) return emptyDb()
  if (!res.ok) throw new Error(`datenbank-lesen-fehlgeschlagen:${res.status}`)
  const text = await res.text()
  try {
    const parsed = JSON.parse(text) as {
      updatedAt?: string
      albums?: StoredAlbum[]
    }
    if (!parsed || !Array.isArray(parsed.albums)) return emptyDb()
    return {
      version: 1,
      updatedAt: parsed.updatedAt ?? '',
      albums: parsed.albums.map(normalizeAlbum),
    }
  } catch {
    return emptyDb()
  }
}

async function writeDb(db: Db): Promise<void> {
  db.updatedAt = new Date().toISOString()
  await putObject(DB_KEY, JSON.stringify(db, null, 2))
}

let chain: Promise<unknown> = Promise.resolve()

/**
 * Liest, ändert und schreibt die Datenbank nacheinander, damit zwei
 * gleichzeitige Uploads einander nicht überschreiben.
 */
export function updateDb<T>(mutate: (db: Db) => T): Promise<T> {
  const run = chain.then(async () => {
    const db = await readDb()
    const result = await mutate(db)
    await writeDb(db)
    return result
  })
  chain = run.catch(() => undefined)
  return run
}

export function findAlbumByToken(db: Db, token: string): Album | undefined {
  return db.albums.find((album) => album.shareToken === token)
}

export function isExpired(album: Pick<Album, 'expiresAt'>): boolean {
  if (!album.expiresAt) return false
  const time = new Date(album.expiresAt).getTime()
  return Number.isFinite(time) && time < Date.now()
}

/** Gruppen in der Reihenfolge der Kategorien, ohne Kategorie zum Schluss. */
export function sortByCategory(album: Album): MediaItem[] {
  const order = new Map(
    album.categories.map((category, index) => [category.id, index]),
  )
  return [...album.items].sort((a, b) => {
    const ai = a.categoryId !== null ? order.get(a.categoryId) : undefined
    const bi = b.categoryId !== null ? order.get(b.categoryId) : undefined
    const left = ai === undefined ? Number.MAX_SAFE_INTEGER : ai
    const right = bi === undefined ? Number.MAX_SAFE_INTEGER : bi
    return left - right
  })
}
