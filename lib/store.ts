import { demoDb, demoMode } from './demo'
import { readDb } from './db'
import type { Db } from './types'

/** Ohne R2-Schlüssel zeigt die App Beispieldaten statt eines leeren Zustands. */
export function isDemo(): boolean {
  return demoMode()
}

export async function loadDb(): Promise<Db> {
  return isDemo() ? demoDb() : readDb()
}
