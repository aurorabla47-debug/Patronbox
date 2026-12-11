import Notice from '@/components/Notice'
import PackageGallery from '@/components/PackageGallery'
import PasswordGate from '@/components/PasswordGate'
import { hasPackageAccess } from '@/lib/auth'
import { isExpired } from '@/lib/db'
import { mediaUrl } from '@/lib/media'
import { loadDb } from '@/lib/store'
import { resolveTip } from '@/lib/tip'
import type { Album, PublicItem } from '@/lib/types'

export const dynamic = 'force-dynamic'

const CREATOR = process.env.CREATOR_NAME || 'toooons'

export default async function PackagePage({
  params,
  searchParams,
}: {
  params: { token: string }
  searchParams: { album?: string }
}) {
  const db = await loadDb()
  const pkg = db.packages.find((entry) => entry.shareToken === params.token)

  if (!pkg) {
    return (
      <main className="shell shell-narrow">
        <Notice title="Dieser Paket-Link führt nirgendwohin">
          <p className="lede">
            Der Link ist ungültig oder wurde neu erzeugt. Frage am besten nach
            dem aktuellen Link.
          </p>
        </Notice>
      </main>
    )
  }

  if (isExpired(pkg)) {
    return (
      <main className="shell shell-narrow">
        <Notice title="Dieser Paket-Link ist abgelaufen">
          <p className="lede">
            Das Paket „{pkg.name}“ ist nicht mehr verfügbar. Melde dich bei{' '}
            {CREATOR}, wenn du noch einmal hineinschauen möchtest.
          </p>
        </Notice>
      </main>
    )
  }

  if (pkg.passwordHash && !hasPackageAccess(pkg)) {
    return (
      <main className="shell shell-narrow">
        <PasswordGate
          token={pkg.shareToken}
          creator={CREATOR}
          title={pkg.name}
        />
      </main>
    )
  }

  const albums: Album[] = pkg.albumIds
    .map((id) => db.albums.find((album) => album.id === id))
    .filter((album): album is Album => Boolean(album))

  const payload = await Promise.all(
    albums.map(async (album) => {
      const items: PublicItem[] = []
      for (const item of album.items) {
        items.push({
          id: item.id,
          name: item.name,
          kind: item.kind,
          size: item.size,
          url: await mediaUrl(item.key),
          downloadUrl: album.allowDownload
            ? item.key.startsWith('/')
              ? item.key
              : `/api/s/${pkg.shareToken}/download?item=${item.id}`
            : null,
          category:
            album.categories.find((category) => category.id === item.categoryId)
              ?.name ?? null,
        })
      }
      return {
        id: album.id,
        title: album.title,
        description: album.description,
        allowDownload: album.allowDownload,
        tipEnabled: album.tipEnabled,
        items,
      }
    }),
  )

  const initial =
    albums.find((album) => album.id === searchParams.album)?.id ??
    albums[0]?.id ??
    ''

  return (
    <main className="shell">
      <PackageGallery
        name={pkg.name}
        tier={pkg.tier}
        creator={CREATOR}
        expiresAt={pkg.expiresAt}
        albums={payload}
        initialAlbumId={initial}
        tipBase={resolveTip(db.settings.tipUrl)}
      />
    </main>
  )
}
