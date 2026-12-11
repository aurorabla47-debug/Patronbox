import Link from 'next/link'
import CorsSetup from '@/components/CorsSetup'
import LoginScreen from '@/components/LoginScreen'
import Notice from '@/components/Notice'
import SetupCheck from '@/components/SetupCheck'
import Wordmark from '@/components/Wordmark'
import { isOwner, usesFallbackPassword } from '@/lib/auth'
import { bucketName, storageConfigured } from '@/lib/r2'
import { isDemo } from '@/lib/store'

export const dynamic = 'force-dynamic'

export default function SetupPage() {
  if (!isOwner()) {
    return (
      <main className="shell shell-narrow">
        <div className="topbar">
          <Wordmark />
        </div>
        <LoginScreen fallback={usesFallbackPassword()} />
      </main>
    )
  }

  return (
    <main className="shell shell-narrow">
      <div className="topbar">
        <Link className="brand" href="/">
          <Wordmark />
        </Link>
        <Link className="btn-link" href="/">
          Zurück zu den Alben
        </Link>
      </div>

      <CorsSetup configured={storageConfigured()} />
      <SetupCheck />

      <Notice title="Zwei Werte zum Verbinden" tone="warn">
        <p className="lede">
          {isDemo()
            ? `Dein Bucket „${bucketName()}“ ist schon eingetragen. Es fehlt nur noch das API-Token – danach wird aus den Beispiel-Alben dein eigener Bereich.`
            : 'Der Speicher ist verbunden. Diese Seite brauchst du nur, wenn du das Token einmal wechselst.'}
        </p>
        <p className="hint">
          Konto-ID und Bucket-Name habe ich aus deiner R2-Adresse übernommen.
          Deine Domain toooons.org wird dafür nicht gebraucht – und der Bucket
          bleibt bitte privat, sonst kann jeder die Dateien laden.
        </p>

        <ol className="steps">
          <li>
            Bucket <code>{bucketName()}</code> öffnen →{' '}
            <em>Settings → CORS Policy → Edit</em> und diese Regel einfügen,
            damit der Browser direkt hochladen darf:
            <div className="code" style={{ marginTop: 8 }}>{`[
  {
    "AllowedOrigins": ["*"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]`}</div>
          </li>
          <li>
            Auf{' '}
            <a
              href="https://dash.cloudflare.com/?to=/:account/r2/api-tokens"
              target="_blank"
              rel="noreferrer"
            >
              Manage R2 API Tokens → Create API token
            </a>{' '}
            ein Token mit „Object Read &amp; Write“ erstellen, beschränkt auf
            diesen Bucket.
          </li>
          <li>
            Danach <strong>Access Key ID</strong> und{' '}
            <strong>Secret Access Key</strong> kopieren – das Secret wird nur
            dieses eine Mal angezeigt.
          </li>
          <li>
            Beide Werte in Project Details unter <em>API Keys</em> eintragen, dann
            die Seite neu laden.
          </li>
        </ol>

        <ul className="key-list">
          <li>
            <code>R2_ACCESS_KEY_ID</code>
            <span>Access Key ID des R2-API-Tokens</span>
          </li>
          <li>
            <code>R2_SECRET_ACCESS_KEY</code>
            <span>Secret Access Key, wird nur einmal angezeigt</span>
          </li>
        </ul>

        <p className="hint">
          Optional: <code>OWNER_PASSWORD</code> für dein eigenes Anmeldepasswort
          (statt 12345) und <code>CREATOR_NAME</code> für deinen Namen auf der
          Seite deiner Mitglieder.
        </p>
      </Notice>
    </main>
  )
}
