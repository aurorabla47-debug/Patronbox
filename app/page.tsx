import Link from 'next/link'
import DashboardClient from '@/components/DashboardClient'
import LoginScreen from '@/components/LoginScreen'
import LogoutButton from '@/components/LogoutButton'
import PackagesClient from '@/components/PackagesClient'
import TipSettings from '@/components/TipSettings'
import Wordmark from '@/components/Wordmark'
import { isOwner, usesFallbackPassword } from '@/lib/auth'
import { publicBaseUrl } from '@/lib/base'
import { mediaUrl } from '@/lib/media'
import { isDemo, loadDb } from '@/lib/store'
import type { AlbumSummary } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  if (!isOwner()) {
    return (
      <main className="shell">
        <div className="topbar">
          <Wordmark />
        </div>
        <LoginScreen fallback={usesFallbackPassword()} />
      </main>
    )
  }

  const demo = isDemo()
  const baseUrl = publicBaseUrl()
  const db = await loadDb()
  const albums = [...db.albums].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const summaries: AlbumSummary[] = await Promise.all(
    albums.map(async (album) => {
      const cover = album.items.find((item) => item.kind === 'image')
      let coverUrl: string | null = null
      if (cover) {
        try {
          coverUrl = await mediaUrl(cover.key)
        } catch {
          coverUrl = null
        }
      }
      return {
        id: album.id,
        title: album.title,
        description: album.description,
        tier: album.tier,
        count: album.items.length,
        coverUrl,
        shareToken: album.shareToken,
        hasPassword: Boolean(album.passwordHash),
        expiresAt: album.expiresAt,
        allowDownload: album.allowDownload,
        createdAt: album.createdAt,
      }
    }),
  )

  return (
    <main className="shell">
      <div className="topbar">
        <Wordmark />
        <LogoutButton />
      </div>

      {demo ? (
        <div className="note">
          <span>
            <strong>Demo-Modus.</strong> Beispieldaten zum Ansehen – hochladen
            und speichern noch nicht.
          </span>
          <Link className="btn-link" href="/einrichten">
            Speicher verbinden
          </Link>
        </div>
      ) : usesFallbackPassword() ? (
        <div className="note">
          <span>
            <strong>Vorläufiges Passwort:</strong> 12345 – vor dem Teilen unter
            API Keys → OWNER_PASSWORD ändern.
          </span>
        </div>
      ) : null}

      <TipSettings tipUrl={db.settings.tipUrl} demo={demo} />

      <PackagesClient
        packages={db.packages.map((pkg) => ({
          id: pkg.id,
          name: pkg.name,
          tier: pkg.tier,
          count: pkg.albumIds.length,
          shareToken: pkg.shareToken,
          hasPassword: Boolean(pkg.passwordHash),
          expiresAt: pkg.expiresAt,
          albumIds: pkg.albumIds,
        }))}
        albums={albums.map((album) => ({ id: album.id, title: album.title }))}
        baseUrl={baseUrl}
        demo={demo}
      />

      <DashboardClient albums={summaries} baseUrl={baseUrl} demo={demo} />
    </main>
  )
}
