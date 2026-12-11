'use client'

import { useState } from 'react'
import PatronGallery from './PatronGallery'
import TipBox from './TipBox'
import { formatDate } from '@/lib/format'
import type { PublicItem } from '@/lib/types'

type PackageAlbum = {
  id: string
  title: string
  description: string
  allowDownload: boolean
  tipEnabled: boolean
  items: PublicItem[]
}

export default function PackageGallery({
  name,
  tier,
  creator,
  expiresAt,
  albums,
  initialAlbumId,
  tipBase = null,
}: {
  name: string
  tier: string | null
  creator: string
  expiresAt: string | null
  albums: PackageAlbum[]
  initialAlbumId: string
  tipBase?: string | null
}) {
  const [activeId, setActiveId] = useState(initialAlbumId)
  const active = albums.find((album) => album.id === activeId) ?? albums[0]

  function select(id: string) {
    setActiveId(id)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.set('album', id)
      window.history.replaceState(null, '', url.toString())
    }
  }

  return (
    <>
      <header className="hero">
        <h1 className="hero-title">{name}</h1>
        <div className="hero-meta">
          <span className="badge">
            {albums.length} {albums.length === 1 ? 'Album' : 'Alben'}
          </span>
          <span className="badge">
            {expiresAt
              ? `Zugang bis ${formatDate(expiresAt)}`
              : 'Ohne Ablaufdatum'}
          </span>
        </div>

        {albums.length > 1 ? (
          <div className="chips" style={{ marginTop: 20 }}>
            {albums.map((album) => (
              <button
                key={album.id}
                className={`chip ${album.id === active?.id ? 'active' : ''}`}
                type="button"
                onClick={() => select(album.id)}
              >
                {album.title}
                <span>{album.items.length}</span>
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {active ? (
        <div key={active.id}>
          {active.description ? (
            <p className="lede" style={{ marginBottom: 18 }}>
              {active.description}
            </p>
          ) : null}
          <PatronGallery
            creator={creator}
            title={active.title}
            description={active.description}
            items={active.items}
            allowDownload={active.allowDownload}
            expiresAt={expiresAt}
            compact
          />
          {tipBase && active.tipEnabled ? (
            <TipBox base={tipBase} creator={creator} />
          ) : null}
        </div>
      ) : (
        <p className="hint">In diesem Paket ist noch nichts veröffentlicht.</p>
      )}

      <p className="footer-note">
        Privater Paket-Link für {creator}. Bitte nicht öffentlich teilen.
      </p>
    </>
  )
}
