# toooons

Eine private Dropbox für Bilder und Videos: du lädst hoch, bekommst einen
geheimen Link und schickst ihn an deine zahlenden Patreon-Mitglieder.

- **Nur du** kommst in den Upload-Bereich (Passwort `OWNER_PASSWORD`, vorläufig
  `12345`).
- **Jedes Album** hat einen zufälligen, nicht erratbaren Link (`/s/<token>`),
  optional mit eigenem Passwort und Download-Sperre.
- **Zugang: 1 Monat.** Jedes Album ist einen Monat lang abrufbar; im Editor
  verlängerst du ihn mit „+ 1 Monat“, und ein neu erzeugter Link beginnt
  ebenfalls einen frischen Monat.
- **Pakete:** Ein Paket bündelt mehrere Alben unter einem Link
  (`/p/<token>`) – gedacht pro Abo-Stufe, z. B. „Gold – alle Alben“. Deine
  Mitglieder wechseln im Paket oben zwischen den Alben, ohne weitere Links.
- **Stufen:** Jedes Album kann eine Patreon-Stufe tragen (z. B. „Silber“,
  „Gold“). Sichtbar ist das nur für dich – es hilft, den richtigen Link an die
  richtige Stufe zu schicken. Bezahlt wird bei Patreon, die App prüft nichts.
- **Dateien liegen privat** in deinem eigenen Cloudflare-R2-Bucket. Ausgeliefert
  wird nur über kurzlebige signierte Links (24 h), nie über einen offenen Bucket.
- **Uploads laufen direkt vom Browser zu R2**, der Server sieht die Datei nicht –
  auch große Videos sind kein Problem.

## Erst mal ansehen: Demo-Modus

Solange kein R2-Bucket verbunden ist, zeigt die App drei Beispiel-Alben aus
`public/demo` – mit Freigabe-Links, einem passwortgeschützten Album (Passwort
`patreon`) und einem abgelaufenen Link. Ansehen, Durchklicken und Link kopieren
funktionieren, Hochladen und Speichern nicht; die App sagt das auch selbst.
Sobald die R2-Schlüssel eingetragen und veröffentlicht sind, verschwindet die
Demo von selbst.

## Einmalige Einrichtung

### 1. Cloudflare R2 (Speicher, 10 GB gratis)

1. Auf [dash.cloudflare.com](https://dash.cloudflare.com) anmelden und **R2
   Object Storage** öffnen (einmalig aktivieren, Zahlungsart hinterlegen –
   die 10 GB im Monat sind kostenlos).
2. **Create bucket** – Name `aurorabbb`, Region egal.
3. Bucket öffnen → **Settings → CORS Policy → Edit** und das hier einfügen,
   damit der Browser direkt hochladen darf – oder unter `/einrichten` einfach
   **„CORS setzen“** drücken (macht dasselbe über die API):

```json
[
  {
    "AllowedOrigins": ["*"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

4. Oben rechts auf dem R2-Dashboard: **Account ID** kopieren.
5. **Manage R2 API Tokens → Create API token** → Berechtigung
   *Object Read & Write*, am besten nur für diesen Bucket. Danach siehst du
   **Access Key ID** und **Secret Access Key** – das Secret erscheint nur
   einmal.

### 2. Schlüssel in der App eintragen

In den Project Details unter **API Keys** ausfüllen – Konto und Bucket
(`aurorabbb`) stehen schon in `lib/r2.ts`, es fehlen nur die Token-Schlüssel:

| Schlüssel | Wert |
| --- | --- |
| `R2_ACCESS_KEY_ID` | Access Key ID des API-Tokens |
| `R2_SECRET_ACCESS_KEY` | Secret Access Key des API-Tokens |
| `OWNER_PASSWORD` | dein Anmeldepasswort – solange leer gilt vorläufig `12345` |
| `CREATOR_NAME` | optional: dein Name für die Gäste-Seite |
| `PUBLIC_BASE_URL` | optional: eigene Adresse für die Freigabe-Links |

Danach **Run** (Vorschau) oder **Publish** (öffentlicher Link) – die
Schlüssel kommen mit dem nächsten Veröffentlichen an.

Solange `OWNER_PASSWORD` leer ist, gilt das vorläufige Passwort `12345`, damit du
sofort hineinkommst. Sobald du ein eigenes einträgst, gilt nur noch das – und
die bisherigen Anmelde-Cookies werden ungültig. Vor dem Teilen der Seite also
unbedingt ein eigenes, langes Passwort setzen.

Die Datenbank (Albums, Titel, Passwort-Hashes) liegt als kleine JSON-Datei
`datenbank.json` im selben Bucket.

## So arbeitest du damit

1. Alben anlegen (Titel, optional Passwort, Stufe) – der Zugang läuft 1 Monat.
2. Im Dashboard unter **Pakete** ein Paket für jede Abo-Stufe anlegen und die
   passenden Alben anklicken („Alben wählen“). Ein Paket-Link genügt für alle
   Alben darin.
3. Kategorien anlegen, um Bilder und Videos zu sortieren (z. B. „Portraits“,
   „Landschaft“). Neue Uploads landen in der gerade gewählten Kategorie, und
   jede Datei lässt sich über das Menü an ihrer Kachel umsortieren.
4. Bilder und Videos hochladen – in den Alben.
5. „Link kopieren“ und den Link in deinem Patreon-Post oder per
   Direktnachricht an zahlende Mitglieder schicken – beim Paket sehen sie alle
   Alben, in den Alben die Kategorien als Abschnitte mit Überschrift.
5. Bei Bedarf: Link neu erzeugen (alter Link wird ungültig), Passwort setzen,
   Downloads abschalten oder das Album löschen.

## Trinkgeld über PayPal

Jedes Album kann unter seiner Galerie einen Trinkgeld-Block zeigen: „3 €“, „5 €“,
„10 €“ und „Anderer Betrag“. Er führt direkt zu deinem PayPal.Me-Link – es läuft
kein Geld und kein Schlüssel über die App, du brauchst keine PayPal-API.

1. In deinem PayPal-Konto **PayPal.Me** einrichten (Profil → „Geld anfordern“ /
   „paypal.me“) – du bekommst eine Adresse wie `paypal.me/toooons`.
2. Unter *API Keys* eintragen:

| Schlüssel | Wert |
| --- | --- |
| `TIP_URL` | `https://paypal.me/toooons` |

3. Im Album-Editor lässt sich der Block pro Album mit „Trinkgeld über PayPal
   anbieten“ aus- und einschalten.

Der Betrag wird als Pfad angehängt (`…/5`), die Währung ist die deines
PayPal-Kontos. Ohne `TIP_URL` erscheint der Block in keinem Album.

## Eigene Domain: toooons.org

Freigabe-Links zeigen standardmäßig auf **https://toooons.org** (in
`lib/base.ts` hinterlegt). Damit sie auch wirklich öffnen, muss die Domain auf
das Ziel zeigen, unter dem die Seite veröffentlicht ist – bei Cloudflare DNS ein
CNAME-Eintrag für `@` und `www` auf dieses Ziel.

Wer eine andere Adresse will, trägt sie unter *API Keys* ein:

| Schlüssel | Wert |
| --- | --- |
| `PUBLIC_BASE_URL` | z. B. `https://toooons.org` |

Damit Links zum Testen auf der Vorschau-Adresse bleiben, lässt sich dort
vorübergehend `PUBLIC_BASE_URL` auf die Vorschau-Adresse setzen.

## Sicherheit – kurz

- Links sind 18 Byte Zufall (`randomBytes(18).toString('base64url')`, 24 Zeichen,
  144 Bit) – nicht erratbar und nicht ableitbar, auch nicht aus Titel oder Stufe.
- Passwörter werden mit `scrypt` und eigenem Salt gespeichert, nie im Klartext.
- Nach Passworteingabe bekommt der Browser ein HTTP-only-Cookie, das nur für
  dieses eine Album bzw. Paket gilt.
- Anmelde- und Passwortversuche sind gebremst (Rate Limit).
- Freigabe-Seiten senden `noindex`, `no-referrer` und `Cache-Control: no-store`
  (`next.config.mjs`, `app/layout.tsx`) – Suchmaschinen und fremde Seiten erfahren
  weder Adresse noch Inhalt.
- Media-Links sind nach 24 h abgelaufen; wer den Link weitergibt, verliert
  nichts dauerhaft – „Link neu erzeugen“ macht alte Verweise wertlos.

Das ist ein Zugangsschutz über geheime Links und Passwörter, keine
Patreon-Anmeldung. Wenn du echte Patreon-Mitgliedschaften prüfen willst, lässt
sich das später über die Patreon-API ergänzen.

## Entwicklung

```bash
npm install
npm run dev   # http://localhost:3000
npm run build && npm start
```

Das Projekt ist eine Next.js-App (App Router) und wird als Server-App über das
`Dockerfile` veröffentlicht; der Server liest `PORT` (Standard 8080).

Auf einem eigenen Server (Hetzner) läuft sie als Container – Schritt für Schritt
in [DEPLOY.md](DEPLOY.md), mit `docker-compose.yml` und `.env.example` daneben.
