# Auf dem eigenen Server (Hetzner)

Die App ist eine normale Server-App: ein Container, der auf Port 8080 lauscht.
Bilder, Videos und die `datenbank.json` liegen in Cloudflare R2 – auf dem Server
selbst muss nichts gespeichert oder gesichert werden. Deshalb genügt ein kleiner
Server (1 vCPU, 2 GB reichen; Hetzner Cloud z. B. CX22).

Alles Weitere läuft über `docker-compose.yml` im Projekt.

## 1. Server aufsetzen

Auf dem Server (Ubuntu/Debian, als `root` oder mit `sudo`):

```bash
# Docker mit compose
curl -fsSL https://get.docker.com | sh

# Firewall: nur SSH und Web
ufw allow OpenSSH
ufw allow 80,443/tcp
ufw enable
```

Bei Hetzner Cloud zusätzlich im Cloud-Firewall dieselben Ports freigeben, falls
eine aktiv ist.

## 2. Repository holen

Das Repository ist privat, der Server braucht also einen Lese-Zugang. Am einfachsten
ein **Deploy Key** (nur lesen):

```bash
ssh-keygen -t ed25519 -N '' -f ~/.ssh/github -C hetzner
cat ~/.ssh/github.pub
```

Den ausgegebenen Schlüssel auf GitHub eintragen:
`https://github.com/aurorabla47-debug/Patronbox/settings/keys` → **Add deploy key**,
Häkchen bei „Allow write access“ **nicht** setzen.

Dann klonen:

```bash
ssh-keyscan github.com >> ~/.ssh/known_hosts
GIT_SSH_COMMAND='ssh -i ~/.ssh/github' \
  git clone git@github.com:aurorabla47-debug/Patronbox.git ~/toooons
```

(Statt Deploy Key geht auch ein *fine-grained personal access token* mit
„Contents: Read“ – dann
`git clone https://<token>@github.com/aurorabla47-debug/Patronbox.git`.)

## 3. Schlüssel eintragen

```bash
cd ~/toooons
cp .env.example .env
nano .env
```

Pflicht sind `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` (Cloudflare R2) und ein
eigenes `OWNER_PASSWORD` – ohne es gilt weiterhin `12345`. `SESSION_SECRET` mit
`openssl rand -base64 32` erzeugen. `PUBLIC_BASE_URL` steht schon auf
`https://toooons.org`.

Die `.env` bleibt auf dem Server und ist per `.gitignore` vom Repository
ausgeschlossen.

## 4. Starten

```bash
docker compose up -d --build
docker compose logs -f      # Strg+C beendet nur die Anzeige
```

Der erste Build dauert ein paar Minuten. Danach antwortet die App auf
`127.0.0.1:8080` – bewusst nur lokal, damit sie nur über HTTPS von außen
erreichbar ist.

## 5. HTTPS (Caddy, Zertifikat automatisch)

```bash
apt install -y caddy
nano /etc/caddy/Caddyfile
```

Genau das hineinschreiben (der Rest der Datei kann weg):

```
toooons.org, www.toooons.org {
	reverse_proxy 127.0.0.1:8080
}
```

```bash
systemctl reload caddy
```

Caddy holt sich das Let's-Encrypt-Zertifikat selbst und gibt
`X-Forwarded-Proto`/`-Host` weiter, die die App für die Freigabe-Links liest.

## 6. DNS

Bei Cloudflare einen **A**-Eintrag für `@` und `www` auf die IPv4 des Servers
(und `AAAA` auf die IPv6). Beide auf **DNS only** (graue Wolke) stellen, sonst
kommt das Zertifikat von Caddy nicht durch. Wer den Cloudflare-Proxy will, braucht
stattdessen ein Origin-Zertifikat und „Full (strict)“.

## 7. Einmal durchprüfen

1. `https://toooons.org` öffnen und mit `OWNER_PASSWORD` anmelden.
2. `https://toooons.org/einrichten` öffnen: dort steht, was noch fehlt.
3. **CORS setzen** drücken (oder in R2 in den Bucket-Settings eintragen) – ohne
   das blockiert der Browser den direkten Upload nach R2.
4. Ein Album anlegen und eine Datei hochladen.

## 8. Aktualisieren

Nach einem neuen Stand im Repository:

```bash
cd ~/toooons
git pull
docker compose up -d --build
```

Nur die `.env` wird dabei nicht angefasst. Der Container startet neu, die Daten in
R2 bleiben.

## Wenn etwas nicht geht

```bash
docker compose ps
docker compose logs --tail=100
```

- **502 von Caddy**: der Container läuft nicht – `docker compose ps`.
- **„Demo-Modus“ in der App**: `R2_ACCESS_KEY_ID`/`R2_SECRET_ACCESS_KEY` fehlen
  in der `.env` oder der Container wurde nach dem Eintragen nicht neu gestartet.
- **„Netzwerkfehler“ beim Upload**: CORS am Bucket fehlt (Schritt 7.3).
- **Freigabe-Links zeigen auf die falsche Adresse**: `PUBLIC_BASE_URL` prüfen.

## Statt auf dem Server bauen

Auf einem kleinen Server dauert `--build` einige Minuten. Wer das nicht will, baut
das Image per GitHub Actions und lädt es in die GitHub Container Registry
(`ghcr.io`); auf dem Server genügt dann `docker compose pull` und
`docker compose up -d`. Nötig ist das nicht.
