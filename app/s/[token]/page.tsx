import Notice from '@/components/Notice'
import PasswordGate from '@/components/PasswordGate'
import PatronGallery from '@/components/PatronGallery'
import { hasAlbumAccess } from '@/lib/auth'
import { findAlbumByToken, isExpired, sortByCategory } from '@/lib/db'
import { demoPassword } from '@/lib/demo'
import { mediaUrl } from '@/lib/media'
import { isDemo, loadDb } from '@/lib/store'
import { resolveTip } from '@/lib/tip'
import type { PublicItem } from '@/lib/types'

export const dynamic = 'force-dynamic'

const CREATOR = process.env.CREATOR_NAME || 'toooons'

export default async function SharePage({
  params,
}: {
  params: { token: string }
}) {
  const db = await loadDb()
  const album = findAlbumByToken(db, params.token)

  if (!album) {
    return (
      <main className="shell shell-narrow">
        <Notice title="Dieser Link führt nirgendwohin">
          <p className="lede">
            Der Link ist ungültig oder wurde neu erzeugt. Frage am besten nach
            dem aktuellen Link in deiner Patreon-Nachricht.
          </p>
        </Notice>
      </main>
    )
  }

  if (isExpired(album)) {
    return (
      <main className="shell shell-narrow">
        <Notice title="Dieser Link ist abgelaufen">
          <p className="lede">
            Das Album „{album.title}“ ist nicht mehr verfügbar. Melde dich bei{' '}
            {CREATOR}, wenn du noch einmal hineinschauen möchtest.
          </p>
        </Notice>
      </main>
    )
  }

  if (album.passwordHash && !hasAlbumAccess(album)) {
    return (
      <main className="shell shell-narrow">
        <PasswordGate
          token={album.shareToken}
          creator={CREATOR}
          title={album.title}
          hint={
            isDemo()
              ? `Demo-Album – das Passwort lautet „${demoPassword}“.`
              : undefined
          }
        />
      </main>
    )
  }

  const items: PublicItem[] = []
  for (const item of sortByCategory(album)) {
    items.push({
      id: item.id,
      name: item.name,
      kind: item.kind,
      size: item.size,
      url: await mediaUrl(item.key),
      downloadUrl: album.allowDownload
        ? item.key.startsWith('/')
          ? item.key
          : `/api/s/${album.shareToken}/download?item=${item.id}`
        : null,
      category:
        album.categories.find((category) => category.id === item.categoryId)
          ?.name ?? null,
    })
  }

  return (
    <main className="shell">
      <PatronGallery
        creator={CREATOR}
        title={album.title}
        description={album.description}
        items={items}
        allowDownload={album.allowDownload}
        expiresAt={album.expiresAt}
        tipBase={album.tipEnabled ? resolveTip(db.settings.tipUrl) : null}
      />
    </main>
  )
}
