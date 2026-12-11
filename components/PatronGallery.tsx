'use client'

import { useEffect, useRef, useState } from 'react'
import type { TouchEvent } from 'react'
import PatronGalleryTip from '@/components/TipBox'
import { formatBytes, formatDate } from '@/lib/format'
import type { PublicItem } from '@/lib/types'

type Entry = { item: PublicItem; index: number }

export default function PatronGallery({
  creator,
  title,
  description,
  items,
  allowDownload,
  expiresAt,
  tipBase = null,
  compact = false,
}: {
  creator: string
  title: string
  description: string
  items: PublicItem[]
  allowDownload: boolean
  expiresAt: string | null
  tipBase?: string | null
  compact?: boolean
}) {
  const [open, setOpen] = useState<number | null>(null)
  const slidesRef = useRef<HTMLDivElement>(null)
  const startX = useRef<number | null>(null)
  const movedX = useRef(0)

  function step(delta: number) {
    setOpen((value) =>
      value === null ? value : (value + delta + items.length) % items.length,
    )
  }

  function onTouchStart(event: TouchEvent<HTMLDivElement>) {
    startX.current = event.touches[0]?.clientX ?? null
    movedX.current = 0
    if (slidesRef.current) slidesRef.current.style.transition = 'none'
  }

  function onTouchMove(event: TouchEvent<HTMLDivElement>) {
    if (startX.current === null) return
    const delta = (event.touches[0]?.clientX ?? 0) - startX.current
    movedX.current = delta
    if (slidesRef.current) {
      slidesRef.current.style.transform = `translate3d(${delta * 0.7}px, 0, 0)`
    }
  }

  function onTouchEnd() {
    const delta = movedX.current
    const slides = slidesRef.current
    startX.current = null
    movedX.current = 0
    if (slides) {
      slides.style.transition = 'transform 0.22s ease'
      slides.style.transform = 'translate3d(0, 0, 0)'
    }
    if (Math.abs(delta) > 48) step(delta < 0 ? 1 : -1)
  }

  useEffect(() => {
    if (open === null) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(null)
      if (event.key === 'ArrowRight') step(1)
      if (event.key === 'ArrowLeft') step(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, items.length])

  const groups: { title: string | null; entries: Entry[] }[] = []
  items.forEach((item, index) => {
    const last = groups[groups.length - 1]
    if (last && last.title === item.category) last.entries.push({ item, index })
    else groups.push({ title: item.category, entries: [{ item, index }] })
  })
  const sectioned = groups.length > 1 || (groups[0]?.title ?? null) !== null

  const images = items.filter((item) => item.kind === 'image').length
  const videos = items.length - images
  const current = open === null ? null : items[open]

  return (
    <>
      {compact ? null : (
        <header className="hero">
          <div className="hero-head">
            <h1 className="hero-title">{title}</h1>
            {tipBase ? (
              <a
                className="tip-button"
                href={tipBase}
                target="_blank"
                rel="noreferrer"
              >
                Trinkgeld
              </a>
            ) : null}
          </div>
          {description ? <p className="lede">{description}</p> : null}
          <div className="hero-meta">
            <span className="badge">
              {images} {images === 1 ? 'Bild' : 'Bilder'}
            </span>
            {videos > 0 ? (
              <span className="badge">
                {videos} {videos === 1 ? 'Video' : 'Videos'}
              </span>
            ) : null}
            <span className="badge">
              {allowDownload ? 'Download erlaubt' : 'Nur ansehen'}
            </span>
            <span className="badge">
              {expiresAt
                ? `Zugang bis ${formatDate(expiresAt)}`
                : 'Ohne Ablaufdatum'}
            </span>
          </div>
        </header>
      )}

      {items.length === 0 ? (
        <div className="card">
          <p className="hint">Hier ist noch nichts veröffentlicht.</p>
        </div>
      ) : (
        groups.map((group, groupIndex) => (
          <section
            className="gallery-section"
            key={`${groupIndex}-${group.title ?? 'ohne'}`}
          >
            {sectioned ? (
              <h2 className="gallery-title">
                {group.title ?? 'Weitere'}
                <span className="gallery-count">{group.entries.length}</span>
              </h2>
            ) : null}
            <div className="gallery">
              {group.entries.map(({ item, index }) => (
                <button
                  className="gallery-item"
                  key={item.id}
                  type="button"
                  onClick={() => setOpen(index)}
                  aria-label={`${title}: ${
                    item.kind === 'video' ? 'Video' : 'Bild'
                  } ${index + 1} öffnen`}
                >
                  {item.kind === 'image' ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={item.url} alt="" loading="lazy" decoding="async" />
                  ) : (
                    <span className="video-frame">
                      <video
                        src={item.url}
                        preload="metadata"
                        muted
                        playsInline
                      />
                      <span className="play-badge" aria-hidden="true" />
                      <span className="video-meta">
                        {formatBytes(item.size)}
                      </span>
                    </span>
                  )}
                </button>
              ))}
            </div>
          </section>
        ))
      )}

      {tipBase ? <PatronGalleryTip base={tipBase} creator={creator} /> : null}

      {compact ? null : (
        <p className="footer-note">
          Privater Link für {creator}. Bitte nicht öffentlich teilen.
        </p>
      )}

      {current ? (
        <div className="lightbox" role="dialog" aria-modal="true">
          <div className="lightbox-head">
            <span className="lightbox-name">{title}</span>
            <span className="lightbox-count">
              {typeof open === 'number' ? open + 1 : 1} / {items.length}
            </span>
            <button
              className="icon-btn"
              type="button"
              onClick={() => setOpen(null)}
              aria-label="Schließen"
            >
              ×
            </button>
          </div>

          <div
            className="lightbox-stage"
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            onTouchCancel={onTouchEnd}
            onClick={(event) => {
              const target = event.target as HTMLElement
              if (target.closest('img, video')) return
              setOpen(null)
            }}
          >
            <div className="lightbox-slides" ref={slidesRef}>
              {current.kind === 'image' ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img key={current.id} src={current.url} alt="" />
              ) : (
                <video
                  key={current.id}
                  src={current.url}
                  controls
                  playsInline
                  autoPlay
                />
              )}
            </div>
          </div>

          {typeof open === 'number' && items.length > 1 ? (
            <div className="lightbox-preload" aria-hidden="true">
              {[items[(open + 1) % items.length], items[(open - 1 + items.length) % items.length]]
                .filter((item) => item && item.kind === 'image')
                .map((item, index) => (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img key={`${item.id}-${index}`} src={item.url} alt="" />
                ))}
            </div>
          ) : null}

          <div className="lightbox-foot">
            {items.length > 1 ? (
              <button
                className="icon-btn"
                type="button"
                aria-label="Vorheriges"
                onClick={() => step(-1)}
              >
                ‹
              </button>
            ) : null}
            {allowDownload && current.downloadUrl ? (
              <a className="btn btn-sm" href={current.downloadUrl}>
                Herunterladen
              </a>
            ) : null}
            {items.length > 1 ? (
              <button
                className="icon-btn"
                type="button"
                aria-label="Nächstes"
                onClick={() => step(1)}
              >
                ›
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  )
}
