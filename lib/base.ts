import { headers } from 'next/headers'

/** Öffentliche Adresse der App. Die Freigabe-Links zeigen hierher. */
const PUBLIC_DOMAIN = 'https://toooons.org'

export function publicBaseUrl(): string {
  const configured = process.env.PUBLIC_BASE_URL?.trim()
  if (configured) return configured.replace(/\/+$/, '')

  const values = headers()
  const host =
    values.get('x-forwarded-host') ?? values.get('host') ?? 'localhost:3000'

  // Schon auf der eigenen Domain? Dann genau diese Adresse nehmen.
  if (host.endsWith('toooons.org')) {
    const proto = values.get('x-forwarded-proto') ?? 'https'
    return `${proto}://${host}`
  }
  return PUBLIC_DOMAIN
}
