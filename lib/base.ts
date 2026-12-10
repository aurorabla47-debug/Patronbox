import { headers } from 'next/headers'

/**
 * Adresse, unter der die Freigabe-Links stehen. Standard ist die aktuelle
 * Adresse der Seite; mit PUBLIC_BASE_URL lässt sich später toooons.org setzen,
 * sobald die Seite dort erreichbar ist.
 */
export function publicBaseUrl(): string {
  const configured = process.env.PUBLIC_BASE_URL?.trim()
  if (configured) return configured.replace(/\/+$/, '')
  const values = headers()
  const host =
    values.get('x-forwarded-host') ?? values.get('host') ?? 'localhost:3000'
  const proto =
    values.get('x-forwarded-proto') ??
    (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}
