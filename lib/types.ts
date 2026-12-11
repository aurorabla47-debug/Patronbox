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
  tier: string | null
  createdAt: string
  shareToken: string
  passwordHash: string | null
  expiresAt: string | null
  allowDownload: boolean
  tipEnabled: boolean
  categories: Category[]
  items: MediaItem[]
}

/** Ein Paket bündelt mehrere Alben unter einem Link (pro Abo-Stufe). */
export type Package = {
  id: string
  name: string
  tier: string | null
  createdAt: string
  shareToken: string
  passwordHash: string | null
  expiresAt: string | null
  albumIds: string[]
}

export type Settings = {
  tipUrl: string | null
}

export type Db = {
  version: number
  updatedAt: string
  settings: Settings
  albums: Album[]
  packages: Package[]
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
  tier: string | null
  count: number
  coverUrl: string | null
  shareToken: string
  hasPassword: boolean
  expiresAt: string | null
  allowDownload: boolean
  createdAt: string
}


export type PackageSummary = {
  id: string
  name: string
  tier: string | null
  count: number
  shareToken: string
  hasPassword: boolean
  expiresAt: string | null
  albumIds: string[]
}
