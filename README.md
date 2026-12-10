# Patronbox

Eine private Dropbox für Bilder und Videos: du lädst hoch, bekommst einen
geheimen Link und schickst ihn an deine zahlenden Patreon-Mitglieder.

- **Nur du** kommst in den Upload-Bereich (Passwort `OWNER_PASSWORD`, vorläufig
  `12345`).
- **Jedes Album** hat einen zufälligen, nicht erratbaren Link (`/s/<token>`),
  optional mit eigenem Passwort und Download-Sperre.
- **Zugang: 1 Monat.** Jedes Album ist einen Monat lang abrufbar; im Editor
  verlängerst du ihn mit „+ 1 Monat“, und ein neu erzeugter Link beginnt
  ebenfalls einen frischen Monat.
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
2. **Create bucket** – Name z. B. `patronbox`, Region egal.
3. Bucket öffnen → **Settings → CORS Policy → Edit** und das hier einfügen,
   damit der Browser direkt hochladen darf:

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

In den Project Details unter **API Keys** ausfüllen:

| Schlüssel | Wert |
| --- | --- |
| `R2_ACCOUNT_ID` | Account ID aus dem R2-Dashboard |
| `R2_ACCESS_KEY_ID` | Access Key ID des API-Tokens |
| `R2_SECRET_ACCESS_KEY` | Secret Access Key des API-Tokens |
| `R2_BUCKET` | Bucket-Name, z. B. `patronbox` |
| `OWNER_PASSWORD` | dein Anmeldepasswort – solange leer gilt vorläufig `12345` |
| `CREATOR_NAME` | optional: dein Name für die Gäste-Seite |

Danach **Run** (Vorschau) oder **Publish** (öffentlicher Link) – die
Schlüssel kommen mit dem nächsten Veröffentlichen an.

Solange `OWNER_PASSWORD` leer ist, gilt das vorläufige Passwort `12345`, damit du
sofort hineinkommst. Sobald du ein eigenes einträgst, gilt nur noch das – und
die bisherigen Anmelde-Cookies werden ungültig. Vor dem Teilen der Seite also
unbedingt ein eigenes, langes Passwort setzen.

Die Datenbank (Albums, Titel, Passwort-Hashes) liegt als kleine JSON-Datei
`datenbank.json` im selben Bucket.

## So arbeitest du damit

1. Album anlegen (Titel, optional Passwort) – der Zugang läuft 1 Monat.
2. Kategorien anlegen, um Bilder und Videos zu sortieren (z. B. „Portraits“,
   „Landschaft“). Neue Uploads landen in der gerade gewählten Kategorie, und
   jede Datei lässt sich über das Menü an ihrer Kachel umsortieren.
3. Bilder und Videos hochladen.
4. „Link kopieren“ und den Link in deinem Patreon-Post oder per
   Direktnachricht an zahlende Mitglieder schicken – die Mitglieder sehen die
   Kategorien als eigene Abschnitte mit Überschrift.
5. Bei Bedarf: Link neu erzeugen (alter Link wird ungültig), Passwort setzen,
   Downloads abschalten oder das Album löschen.

## Eigene Domain: toooons.org

Die Seite läuft zunächst unter der Adresse, die beim Veröffentlichen entsteht.
Damit sie und die Freigabe-Links unter **toooons.org** erscheinen, muss die
Domain auf das Ziel zeigen, unter dem die Seite veröffentlicht ist (bei
Cloudflare DNS ein CNAME-Eintrag für `@` und `www` auf dieses Ziel). Danach unter
*API Keys* eintragen:

| Schlüssel | Wert |
| --- | --- |
| `PUBLIC_BASE_URL` | `https://toooons.org` |

Dann tragen kopierte Freigabe-Links sofort `https://toooons.org/s/…`. Bleibt der
Eintrag leer, nehmen die Links automatisch die Adresse, unter der die Seite
gerade geöffnet ist – deshalb erst eintragen, wenn die Domain wirklich
erreichbar ist.

## Sicherheit – kurz

- Links sind 24 Zeichen Zufall (`randomBytes(18)`), nicht erratbar.
- Passwörter werden mit `scrypt` und eigenem Salt gespeichert, nie im Klartext.
- Nach Passworteingabe bekommt der Browser ein HTTP-only-Cookie, das nur für
  dieses eine Album gilt.
- Anmelde- und Passwortversuche sind gebremst (Rate Limit).
- Media-Links sind nach 24 h abgelaufen; wer den Link weitergibt, verliert
  nichts dauerhaft – „Link neu erzeugen“ macht alte Verweise wertlos.
- Suchmaschinen sind ausgeschlossen (`noindex`).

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
