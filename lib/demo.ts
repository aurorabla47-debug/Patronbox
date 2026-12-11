import { hashPassword } from './auth'
import { storageConfigured } from './r2'
import type { Album, Db, MediaItem } from './types'

/**
 * Solange kein R2-Bucket verbunden ist, zeigt die App Beispiel-Alben aus
 * public/demo. So lässt sich alles ansehen und der Freigabe-Link ausprobieren,
 * ohne dass etwas gespeichert wird.
 */
export function demoMode(): boolean {
  return !storageConfigured()
}

const DEMO_PASSWORD = 'patreon'

function day(offset: number): string {
  return new Date(Date.now() + offset * 86400000).toISOString()
}

function image(
  id: string,
  name: string,
  size: number,
  file: string,
  createdAt: string,
  categoryId: string | null = null,
): MediaItem {
  return {
    id,
    key: `/demo/${file}`,
    name,
    kind: 'image',
    contentType: 'image/jpeg',
    size,
    createdAt,
    categoryId,
  }
}

let cache: Db | null = null

export function demoDb(): Db {
  if (cache) return cache

  const albums: Album[] = [
    {
      id: 'demo-herbst',
      title: 'Shooting im Herbst',
      description:
        'Die Auswahl aus dem Oktober-Shooting. Danke, dass ihr das möglich macht – hier sind die Bilder in voller Auflösung.',
      tier: 'Gold',
      createdAt: day(-14),
      shareToken: 'Hk8vQ2mR7tYzLp4BsWnA9dxE',
      passwordHash: null,
      expiresAt: day(16),
      allowDownload: true,
      tipEnabled: true,
      categories: [
        { id: 'demo-cat-portraits', name: 'Portraits' },
        { id: 'demo-cat-landschaft', name: 'Landschaft' },
        { id: 'demo-cat-details', name: 'Details' },
      ],
      items: [
        image(
          'demo-h3',
          'Portrait im Gegenlicht.jpg',
          97_000,
          '03.jpg',
          day(-15),
          'demo-cat-portraits',
        ),
        image(
          'demo-h1',
          'Herbstlaub am Fenster.jpg',
          214_000,
          '01.jpg',
          day(-14),
          'demo-cat-portraits',
        ),
        image(
          'demo-h2',
          'Weg im Nebel.jpg',
          289_000,
          '02.jpg',
          day(-14),
          'demo-cat-landschaft',
        ),
        image(
          'demo-h4',
          'Waldlicht I.jpg',
          222_000,
          '04.jpg',
          day(-15),
          'demo-cat-landschaft',
        ),
        image(
          'demo-h6',
          'Waldlicht II.jpg',
          227_000,
          '06.jpg',
          day(-16),
          'demo-cat-landschaft',
        ),
        image(
          'demo-h5',
          'Detail: Moos und Regen.jpg',
          349_000,
          '05.jpg',
          day(-16),
          'demo-cat-details',
        ),
      ],
    },
    {
      id: 'demo-studio',
      title: 'Studio – Rohschnitt',
      description:
        'Der erste Schnitt vom Drehtag, nur für euch. Bitte noch nicht weiterschicken, das ist eine Rohfassung.',
      tier: 'Silber',
      createdAt: day(-6),
      shareToken: 'Pq4Tn8JmR2vYbLz7KsWa3fhC',
      passwordHash: hashPassword(DEMO_PASSWORD),
      expiresAt: day(30),
      allowDownload: false,
      tipEnabled: true,
      categories: [{ id: 'demo-cat-set', name: 'Hinter den Kulissen' }],
      items: [
        {
          id: 'demo-s1',
          key: '/demo/clip.mp4',
          name: 'Rohschnitt Studio.mp4',
          kind: 'video',
          contentType: 'video/mp4',
          size: 1_150_000,
          createdAt: day(-6),
          categoryId: null,
        },
        image(
          'demo-s2',
          'Studio-Setup.jpg',
          289_000,
          '02.jpg',
          day(-6),
          'demo-cat-set',
        ),
        image(
          'demo-s3',
          'Lichtprobe.jpg',
          349_000,
          '05.jpg',
          day(-7),
          'demo-cat-set',
        ),
      ],
    },
    {
      id: 'demo-adventskalender',
      title: 'Adventskalender',
      description:
        'Hinter jedem Türchen ein Bild. Der Link war bis kurz nach Weihnachten gültig.',
      tier: null,
      createdAt: day(-40),
      shareToken: 'Zx9Rm3KtV7pQbLn4YwHs2daF',
      passwordHash: null,
      expiresAt: day(-3),
      allowDownload: true,
      tipEnabled: false,
      categories: [],
      items: [
        image('demo-a1', 'Türchen 1.jpg', 222_000, '04.jpg', day(-40)),
        image('demo-a2', 'Türchen 2.jpg', 227_000, '06.jpg', day(-39)),
      ],
    },
  ]

  cache = {
    version: 1,
    updatedAt: day(0),
    settings: { tipUrl: null },
    albums,
    packages: [
      {
        id: 'demo-paket-gold',
        name: 'Gold – alle Alben',
        tier: 'Gold',
        createdAt: day(-14),
        shareToken: 'Dm3nP9kLx4QbWs7YtRv2fHa',
        passwordHash: null,
        expiresAt: day(16),
        albumIds: ['demo-herbst', 'demo-studio'],
      },
    ],
  }
  return cache
}

export const demoPassword = DEMO_PASSWORD
