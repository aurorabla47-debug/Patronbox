import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'crypto'
import { cookies } from 'next/headers'
import type { Album, Package } from './types'

const OWNER_COOKIE = 'pb_owner'
const OWNER_MAX_AGE = 60 * 60 * 24 * 30
const ALBUM_MAX_AGE = 60 * 60 * 24 * 7

/** Vorläufiges Passwort, solange kein eigenes gesetzt ist. */
const FALLBACK_PASSWORD = '12345'

export function ownerPassword(): string {
  return process.env.OWNER_PASSWORD?.trim() || FALLBACK_PASSWORD
}

/** true, solange noch kein eigenes Passwort eintragen wurde. */
export function usesFallbackPassword(): boolean {
  return !process.env.OWNER_PASSWORD?.trim()
}

function secret(): string {
  return process.env.SESSION_SECRET || `toooons:${ownerPassword()}`
}

function hmac(value: string): string {
  return createHmac('sha256', secret()).update(value).digest('base64url')
}

export function checkOwnerPassword(input: string): boolean {
  const a = Buffer.from(input)
  const b = Buffer.from(ownerPassword())
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export function ownerSessionValue(): string {
  return hmac('owner')
}

export function isOwner(): boolean {
  const value = cookies().get(OWNER_COOKIE)?.value
  return Boolean(value) && value === ownerSessionValue()
}

export const ownerCookie = {
  name: OWNER_COOKIE,
  options: {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: true,
    path: '/',
    maxAge: OWNER_MAX_AGE,
  },
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 32).toString('hex')
  return `scrypt:${salt}:${hash}`
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return true
  const parts = stored.split(':')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  const salt = parts[1]
  const expected = Buffer.from(parts[2], 'hex')
  const candidate = scryptSync(password, salt, 32)
  if (candidate.length !== expected.length) return false
  return timingSafeEqual(candidate, expected)
}

function albumCookieName(albumId: string): string {
  return `pb_a_${albumId}`
}

function albumAccessValue(album: Pick<Album, 'id' | 'shareToken'>): string {
  return hmac(`album:${album.id}:${album.shareToken}`)
}

export function hasAlbumAccess(album: Pick<Album, 'id' | 'shareToken'>): boolean {
  const value = cookies().get(albumCookieName(album.id))?.value
  return Boolean(value) && value === albumAccessValue(album)
}

export const albumCookie = {
  name: albumCookieName,
  options: {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: true,
    path: '/',
    maxAge: ALBUM_MAX_AGE,
  },
  value: albumAccessValue,
}

export function newToken(bytes = 18): string {
  return randomBytes(bytes).toString('base64url')
}

function packageCookieName(packageId: string): string {
  return `pb_p_${packageId}`
}

function packageAccessValue(pkg: Pick<Package, 'id' | 'shareToken'>): string {
  return hmac(`paket:${pkg.id}:${pkg.shareToken}`)
}

export function hasPackageAccess(
  pkg: Pick<Package, 'id' | 'shareToken'>,
): boolean {
  const value = cookies().get(packageCookieName(pkg.id))?.value
  return Boolean(value) && value === packageAccessValue(pkg)
}

export const packageCookie = {
  name: packageCookieName,
  options: albumCookie.options,
  value: packageAccessValue,
}

export function newId(): string {
  return randomBytes(8).toString('hex')
}
