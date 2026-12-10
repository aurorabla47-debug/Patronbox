import Link from 'next/link'
import AlbumEditorClient from '@/components/AlbumEditorClient'
import LoginScreen from '@/components/LoginScreen'
import LogoutButton from '@/components/LogoutButton'
import Notice from '@/components/Notice'
import { isOwner, usesFallbackPassword } from '@/lib/auth'
import { publicBaseUrl } from '@/lib/base'
import { mediaUrl } from '@/lib/media'
import { isDemo, loadDb } from '@/lib/store'

export const dynamic = 'force-dynamic'

export default async function AlbumPage({
  params,
}: {
  params: { id: string }
}) {
  if (!isOwner()) {
    return (
      <main className="shell shell-narrow">
        <div className="topbar">
          <span className="brand">
            <span className="brand-dot" />
            Patronbox
          </span>
        </div>
        <LoginScreen fallback={usesFallbackPassword()} />
      </main>
    )
  }

  const demo = isDemo()
  const db = await loadDb()
  const album = db.albums.find((entry) => entry.id === params.id)

  if (!album) {
    return (
      <main className="shell shell-narrow">
        <div className="topbar">
          <span className="brand">
            <span className="brand-dot" />
            Patronbox
          </span>
          <Link className="btn-link" href="/">
            Alle Alben
          </Link>
        </div>
        <Notice title="Dieses Album gibt es nicht mehr">
          <p className="lede">
            Vielleicht wurde es gelöscht. Zurück zur Übersicht.
          </p>
          <div>
            <Link className="btn btn-primary" href="/">
              Zu den Alben
            </Link>
          </div>
        </Notice>
      </main>
    )
  }

  const items = await Promise.all(
    album.items.map(async (item) => ({
      id: item.id,
      name: item.name,
      kind: item.kind,
      size: item.size,
      categoryId: item.categoryId,
      url: await mediaUrl(item.key),
    })),
  )

  return (
    <main className="shell">
      <div className="topbar">
        <Link className="brand" href="/">
          <span className="brand-dot" />
          Patronbox
        </Link>
        <div className="row">
          <Link className="btn-link" href="/">
            Alle Alben
          </Link>
          <LogoutButton />
        </div>
      </div>
      <AlbumEditorClient
        album={{
          id: album.id,
          title: album.title,
          description: album.description,
          shareToken: album.shareToken,
          hasPassword: Boolean(album.passwordHash),
          expiresAt: album.expiresAt,
          allowDownload: album.allowDownload,
          categories: album.categories,
        }}
        items={items}
        baseUrl={publicBaseUrl()}
        demo={demo}
      />
    </main>
  )
}
