import { AwsClient } from 'aws4fetch'
import { createHash } from 'crypto'
import { request as httpsRequest } from 'https'

export class StorageNotConfigured extends Error {
  constructor() {
    super('storage-not-configured')
    this.name = 'StorageNotConfigured'
  }
}

/**
 * Konto und Bucket stehen schon aus der R2-Adresse
 * https://<Account ID>.r2.cloudflarestorage.com/<Bucket>
 * Wer einen anderen Bucket nimmt, trägt ihn unter API Keys ein.
 */
const DEFAULT_ACCOUNT_ID = 'd80d77ffbe463c78f5e71de4f246f36b'
const DEFAULT_BUCKET = 'aurorabbb'

export function accountId(): string {
  return process.env.R2_ACCOUNT_ID?.trim() || DEFAULT_ACCOUNT_ID
}

export function bucketName(): string {
  return process.env.R2_BUCKET?.trim() || DEFAULT_BUCKET
}

/** Es fehlen nur noch die beiden Schlüssel des R2-API-Tokens. */
export function storageConfigured(): boolean {
  return Boolean(
    process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim(),
  )
}

type Config = { accountId: string; bucket: string; client: AwsClient }

let cached: Config | null = null

function config(): Config {
  if (!storageConfigured()) throw new StorageNotConfigured()
  if (!cached) {
    cached = {
      accountId: accountId(),
      bucket: bucketName(),
      client: new AwsClient({
        accessKeyId: process.env.R2_ACCESS_KEY_ID as string,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY as string,
        service: 's3',
        region: 'auto',
        retries: 2,
      }),
    }
  }
  return cached
}

function objectUrl(key: string): string {
  const { accountId, bucket } = config()
  const path = key
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
  return `https://${accountId}.r2.cloudflarestorage.com/${bucket}/${path}`
}

/** Kurzlebiger Lese-Link (24 h), direkt von R2 ausgeliefert. */
export async function presignGet(key: string): Promise<string> {
  const { client } = config()
  const signed = await client.sign(objectUrl(key), {
    method: 'GET',
    aws: { signQuery: true },
  })
  return signed.url
}

/** Upload-Ziel für den Browser: der Server sieht die Datei nie. */
export async function presignPut(key: string): Promise<string> {
  const { client } = config()
  const signed = await client.sign(objectUrl(key), {
    method: 'PUT',
    aws: { signQuery: true },
  })
  return signed.url
}

const REQUEST_TIMEOUT = 6_000

/** Ohne Zeitlimit kann eine hängende Verbindung alles blockieren. */
function timeout(): AbortSignal {
  return AbortSignal.timeout(REQUEST_TIMEOUT)
}

/**
 * Next.js ersetzt im Server `fetch` und schickt einen Rumpf dann als Stream
 * ohne `Content-Length` – R2 lehnt ein normales PUT darauf mit 411 ab. Darum
 * wird hier signiert und selbst per https gesendet, mit fester Länge.
 */
function sendPut(
  url: string,
  body: string,
  headers: Record<string, string>,
): Promise<{ ok: boolean; status: number; text: string }> {
  return config()
    .client.sign(url, {
      method: 'PUT',
      body,
      headers: {
        ...headers,
        'content-length': String(Buffer.byteLength(body)),
      },
    })
    .then(
      (signed) =>
        new Promise((resolve, reject) => {
          const signedHeaders: Record<string, string> = {}
          signed.headers.forEach((value, key) => {
            signedHeaders[key] = value
          })
          const target = new URL(signed.url)
          const req = httpsRequest(
            {
              hostname: target.hostname,
              path: `${target.pathname}${target.search}`,
              method: 'PUT',
              headers: signedHeaders,
            },
            (res) => {
              let text = ''
              res.setEncoding('utf8')
              res.on('data', (chunk: string) => {
                text += chunk
              })
              res.on('end', () => {
                const status = res.statusCode ?? 0
                resolve({ ok: status >= 200 && status < 300, status, text })
              })
            },
          )
          const timer = setTimeout(
            () => req.destroy(new Error('timeout')),
            REQUEST_TIMEOUT,
          )
          req.on('error', (error) => {
            clearTimeout(timer)
            reject(error)
          })
          req.on('close', () => clearTimeout(timer))
          req.end(body)
        }),
    )
}

export async function getObject(key: string): Promise<Response> {
  const { client } = config()
  return client.fetch(objectUrl(key), { method: 'GET', signal: timeout() })
}

export async function putObject(
  key: string,
  body: string,
  contentType = 'application/json',
): Promise<void> {
  let lastError: unknown = null
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await sendPut(objectUrl(key), body, {
        'content-type': contentType,
      })
      if (res.ok) return
      lastError = new Error(`put-failed:${res.status}:${res.text.slice(0, 200)}`)
      if (res.status < 500) break
    } catch (error) {
      lastError = error
    }
  }
  throw lastError instanceof Error ? lastError : new Error('put-failed')
}

export async function deleteObject(key: string): Promise<void> {
  const { client } = config()
  const res = await client.fetch(objectUrl(key), {
    method: 'DELETE',
    signal: timeout(),
  })
  if (!res.ok && res.status !== 404) {
    throw new Error(`delete-failed:${res.status}`)
  }
}


const CORS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<CORSConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
  <CORSRule>
    <AllowedOrigin>*</AllowedOrigin>
    <AllowedMethod>GET</AllowedMethod>
    <AllowedMethod>PUT</AllowedMethod>
    <AllowedHeader>*</AllowedHeader>
    <ExposeHeader>ETag</ExposeHeader>
    <MaxAgeSeconds>3600</MaxAgeSeconds>
  </CORSRule>
</CORSConfiguration>`

/**
 * Setzt die CORS-Regel direkt am Bucket. Ohne sie blockiert der Browser den
 * Upload („Netzwerkfehler“), weil die signierte Adresse auf einer anderen
 * Domain liegt.
 */
export async function setBucketCors(): Promise<void> {
  const { accountId: account, bucket } = config()
  const md5 = createHash('md5').update(CORS_XML).digest('base64')
  const res = await sendPut(
    `https://${account}.r2.cloudflarestorage.com/${bucket}?cors`,
    CORS_XML,
    {
      'content-type': 'application/xml',
      'content-md5': md5,
    },
  )
  if (!res.ok) {
    throw new Error(`cors-${res.status}:${res.text.slice(0, 200)}`)
  }
}

/** Zeigt die Regel, die am Bucket gerade gilt (zur Kontrolle). */
export async function getBucketCors(): Promise<string> {
  const { client, accountId: account, bucket } = config()
  const res = await client.fetch(
    `https://${account}.r2.cloudflarestorage.com/${bucket}?cors`,
    { method: 'GET' },
  )
  const text = await res.text()
  if (!res.ok) throw new Error(`cors-lesen-${res.status}:${text.slice(0, 200)}`)
  return text
}
