import { AwsClient } from 'aws4fetch'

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

export async function getObject(key: string): Promise<Response> {
  const { client } = config()
  return client.fetch(objectUrl(key), { method: 'GET' })
}

export async function putObject(
  key: string,
  body: string,
  contentType = 'application/json',
): Promise<void> {
  const { client } = config()
  const res = await client.fetch(objectUrl(key), {
    method: 'PUT',
    body,
    headers: { 'content-type': contentType },
  })
  if (!res.ok) {
    throw new Error(`put-failed:${res.status}:${await res.text()}`)
  }
}

export async function deleteObject(key: string): Promise<void> {
  const { client } = config()
  const res = await client.fetch(objectUrl(key), { method: 'DELETE' })
  if (!res.ok && res.status !== 404) {
    throw new Error(`delete-failed:${res.status}`)
  }
}
