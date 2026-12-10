import { presignGet } from './r2'

/**
 * Demo-Dateien liegen in public/ und werden direkt ausgeliefert,
 * alles andere kommt signiert aus dem Bucket.
 */
export async function mediaUrl(key: string): Promise<string> {
  if (key.startsWith('/')) return key
  return presignGet(key)
}
