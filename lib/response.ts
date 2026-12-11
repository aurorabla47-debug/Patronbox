export type ApiResult<T> = {
  ok: boolean
  status: number
  data: T | null
  text: string
}

/** Liest die Antwort als JSON – oder behält den Text, wenn es kein JSON ist. */
export async function readApi<T>(res: Response): Promise<ApiResult<T>> {
  const text = await res.text().catch(() => '')
  let data: T | null = null
  try {
    data = text ? (JSON.parse(text) as T) : null
  } catch {
    data = null
  }
  return { ok: res.ok, status: res.status, data, text }
}

/** Fehlertext mit Status und – falls kein JSON – dem Anfang der Antwort. */
export function apiError<T extends { error?: string }>(
  result: ApiResult<T>,
  fallback: string,
): string {
  if (result.data?.error) return result.data.error
  const snippet = result.text
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160)
  return `${fallback} (HTTP ${result.status}${snippet ? `: ${snippet}` : ''})`
}
