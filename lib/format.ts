import type { MediaKind } from './types'

export function kindFor(contentType: string, name: string): MediaKind {
  if (contentType.startsWith('video/')) return 'video'
  if (contentType.startsWith('image/')) return 'image'
  const lower = name.toLowerCase()
  if (/\.(mp4|mov|m4v|webm|ogv|avi|mkv)$/.test(lower)) return 'video'
  return 'image'
}

export function safeName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? 'datei'
  return base.replace(/[^\w.\- ]+/g, '_').slice(0, 80) || 'datei'
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024)),
  )
  const value = bytes / Math.pow(1024, index)
  return `${value.toFixed(index === 0 ? 0 : 1).replace('.', ',')} ${units[index]}`
}

/**
 * Nimmt ein Datum wie aus <input type="date"> (2025-12-31) und macht daraus
 * das Ende dieses Tages. Leer bedeutet: kein Ablaufdatum.
 */
export function normalizeExpiry(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const raw = value.trim()
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T23:59:59` : raw)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

export function dateInputValue(value: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toISOString().slice(0, 10)
}

/** Zugang gilt einen Monat (30 Tage) ab jetzt. */
export function oneMonthFromNow(): string {
  const date = new Date()
  date.setDate(date.getDate() + 30)
  return date.toISOString()
}

export function formatDate(value: string | null): string {
  if (!value) return 'unbegrenzt'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'unbegrenzt'
  return date.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}
