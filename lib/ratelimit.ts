type Bucket = { count: number; reset: number }

const buckets = new Map<string, Bucket>()

/** Grobe Bremse gegen Durchprobieren von Passwörtern. */
export function rateLimit(key: string, limit = 10, windowMs = 10 * 60 * 1000): boolean {
  const now = Date.now()
  if (buckets.size > 5000) buckets.clear()
  const bucket = buckets.get(key)
  if (!bucket || bucket.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs })
    return true
  }
  bucket.count += 1
  return bucket.count <= limit
}
