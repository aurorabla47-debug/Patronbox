export type MediaKind = 'image' | 'video'

export type Category = {
  id: string
  name: string
}

export type MediaItem = {
  id: string
  key: string
  name: string
  kind: MediaKind
  contentType: string
  size: number
  createdAt: string
  categoryId: string | null
}

export type Album = {
  id: string
  title: string
  description: string
  createdAt: string
  shareToken: string
  passwordHash: string | null
  expiresAt: string | null
  allowDownload: boolean
  categories: Category[]
  items: MediaItem[]
}

export type Db = {
  version: number
  updatedAt: string
  albums: Album[]
}

/** Was die Gäste-Seite über eine Datei braucht. */
export type PublicItem = {
  id: string
  name: string
  kind: MediaKind
  size: number
  url: string
  downloadUrl: string | null
  category: string | null
}

export type AlbumSummary = {
  id: string
  title: string
  description: string
  count: number
  coverUrl: string | null
  shareToken: string
  hasPassword: boolean
  expiresAt: string | null
  allowDownload: boolean
  createdAt: string
}
