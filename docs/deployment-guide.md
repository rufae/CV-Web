# Guía de despliegue de Rafita / CV Web

> Arquitectura real: la web y la API viven en el **nodo Dell** (`nodo-dell-1`,
> 192.168.1.121, Tailscale `<dell-tailscale>`), en Docker; la inferencia usa la
> **torre GPU** (`rafael-server`, `<torre-tailscale>:11435`, RTX 3060) y el
> propio **Dell** (`<dell-tailscale>:11434`) como respaldo, siempre por Tailscale.
> Los embeddings (`bge-m3`) se calculan en el Dell.
> El proxy es **nginx-proxy-manager** (también en el Dell): `http://cv-web.home/`
> → `192.168.1.121:8086`. El **HP** (`nodochicohp`) no aloja CVWEB: solo corre
> `localai-fidelity` (8100) y `localai-sales` (8090).

## 0. Servicios en la tailnet

| Nodo | Tailscale | Servicio | Modelo |
|---|---|---|---|
| Torre GPU (rafael-server) | `<torre-tailscale>:11435` | `rafita-ollama-gpu` (Docker, solo tailnet) | `gemma4:12b` |
| Nodo Dell | `<dell-tailscale>:11434` | Ollama + `cvweb_api` (Docker) + nginx-proxy-manager | `gemma4:12b` + `bge-m3:latest` |
| Nodo HP | `<hp-tailscale>` | `localai-fidelity` (8100) y `localai-sales` (8090) | — |

El router (`LLM_PROVIDERS_ORDER=tower,dell`) usa la torre mientras está
encendida y sáltala sin coste cuando está apagada (health check + circuit
breaker). Si la torre está apagada o tarda más de
`LLM_FIRST_TOKEN_TIMEOUT_S`, la respuesta la genera el Dell (más lento).

## 1. Despliegue con Docker en el Dell (el actual)

```bash
# Repo y datos
cd /home/server/proyectos/CVWEB        # ruta actual en el nodo
git pull

# Secretos (una sola vez; luego solo se editan)
cp backend/.env.example .env
chmod 600 .env
nano .env                              # EMAIL/PASSWORD_APPLICATION y METRICS_TOKEN

# Build de la imagen completa (frontend + backend) y arranque
docker compose up -d --build

# Estado
docker compose ps
curl -s http://127.0.0.1:8086/api/status    # {"llm":"online","tier":"gpu"}
curl -s http://127.0.0.1:8086/api/health    # {"status":"ok"}
```

Valores del `.env` en el Dell:

```dotenv
APP_ENV=production
ALLOWED_ORIGINS=
ALLOWED_HOSTS=*
LLM_PROVIDERS_ORDER=tower,dell
LLM_TOWER_URL=http://<torre-tailscale>:11435
LLM_TOWER_MODEL=gemma4:12b
LLM_DELL_URL=http://<dell-tailscale>:11434
LLM_DELL_MODEL=gemma4:12b
LLM_FIRST_TOKEN_TIMEOUT_S=180
LLM_READ_TIMEOUT_S=240
EMBED_URL=http://<dell-tailscale>:11434
EMBED_MODEL=bge-m3:latest
VAULT_PATH=/vault
PUBLIC_VAULT_DIR=Public
CHROMA_PATH=/data/chroma
DATA_PATH=/data
RAG_TOP_K=5
RAG_MIN_SCORE=0.60
RAG_CONTEXT_PREFIX=Rafael Castaño
PUBLIC_CONTACT_ALLOWLIST=rafaelcastanoblanca1805@gmail.com
EMAIL=rafaelcastanoblanca1805@gmail.com
PASSWORD_APPLICATION=xxxx xxxx xxxx xxxx
METRICS_TOKEN=<token-largo-aleatorio>
```

## 2. Bóveda pública e ingesta

El contenedor monta `./vault` en `/vault` (solo lectura) y `./data` en `/data`
(Chroma, feedback, outbox). Solo se indexan notas de `Public/` con
`cv_public: true`.

El repo incluye una **bóveda pública versionada** en `deploy/public-vault/Public`
(bio, experiencia, proyectos, stack, formación con el máster y el TFM). Para
sembrarla en el nodo:

```bash
mkdir -p vault/Public
cp -r deploy/public-vault/Public/. vault/Public/     # añade o actualiza notas
# Añade también tus propias notas Public/ con `cv_public: true` si quieres

# Indexación (dentro del contenedor en marcha)
docker compose exec cvweb python scripts/ingest_public_vault.py --vault /vault --rebuild
```

> La bóveda completa de Rafita (`../rafita/mi_boveda_obsidian`) **no** se
> indexa: no tiene `Public/` ni notas `cv_public: true`. El asistente de la web
> solo ve la carpeta pública curada.

Reindexado diario opcional (cron del usuario `server`):

```cron
0 4 * * * cd /home/server/proyectos/CVWEB && docker compose exec -T cvweb python scripts/ingest_public_vault.py --vault /vault --rebuild >> /home/server/proyectos/CVWEB/data/ingest-cron.log 2>&1
```

## 3. Proxy (nginx-proxy-manager)

En NPM, el proxy host `cv-web.home` apunta a `127.0.0.1:8086`. Para que el
streaming SSE no se bufferee, en **Advanced** del proxy host:

```nginx
proxy_buffering off;
proxy_cache off;
proxy_read_timeout 300s;
```

## 4. Verificación

```bash
curl -sI http://cv-web.home/                      # 200
curl -s  http://cv-web.home/api/status            # {"llm":"online","tier":"gpu"}
# Chat en streaming (SSE):
curl -sN -X POST http://cv-web.home/api/chat \
  -H 'Content-Type: application/json' \
  -d '{"message":"¿Qué proyectos de IA ha hecho Rafael?","lang":"es"}'
```

Prueba desde el móvil: web, chat (debe responder Rafita con fuentes),
formulario, descarga del PDF y tema oscuro. Con la torre apagada, el chat debe
seguir respondiendo vía Dell (más lento) sin errores.

## 4-bis. Desplegar cambios sin commit (desde tu estación)

Mientras trabajas en el rediseño sin subir a GitHub, puedes sincronizar el
árbol de trabajo y reconstruir en el nodo con `rsync`:

```bash
rsync -av --delete \
  --exclude .git --exclude .env \
  --exclude frontend/node_modules --exclude frontend/dist --exclude frontend/dist-ssr \
  --exclude backend/.venv --exclude backend/data \
  --exclude data --exclude vault --exclude vault_deploy \
  ./ nodo-dell-1:/home/server/proyectos/CVWEB/

ssh nodo-dell-1 'cd /home/server/proyectos/CVWEB && ./deploy/deploy-docker.sh'
```

`compose.yaml` tiene prioridad sobre el antiguo `docker-compose.yml`, así que
el build pasa a ser multi-stage (ya no hace falta Node en el nodo). El puerto
8086 va atado a `CVWEB_BIND_IP` (la IP LAN que usa nginx-proxy-manager), no a
`0.0.0.0`.

## 5. Actualizar y revertir

```bash
cd /home/server/proyectos/CVWEB
git pull
docker compose up -d --build          # reconstruye y recrea

# Volver a la imagen anterior (si se etiquetó) o a un commit concreto
git log --oneline -5
git checkout <commit>
docker compose up -d --build
```

## 6. Backup y restauración

```bash
# Estado + secretos (NUNCA al repositorio)
tar czf cvweb-backup-$(date +%F).tgz .env data/ vault/
# Restaurar: descomprimir, `docker compose up -d --build` y reingestar el vault
```

## 7. Alternativa systemd + Caddy (sin Docker)

Si se prefiere el camino del `docs/runbook.md`: usuario `cvweb`, venv en
`/opt/cvweb/venv`, repo en `/opt/cvweb/repo`, `.env` en `/opt/cvweb/.env`,
`deploy/cvweb.service`, `Caddyfile` en `/etc/caddy/` y
`deploy/deploy.sh origin/main`. En ese caso el proxy es Caddy (el CSP del
`deploy/Caddyfile` ya asume assets autoalojados) y el backend escucha en
`127.0.0.1:8000`.

## 9. Desarrollo local (frontend con `npm run dev`)

El servidor de desarrollo de Vite no sirve el backend: necesita un **proxy**
hacia la API de CVWEB. Se configura con `VITE_DEV_API_TARGET`:

```bash
cd frontend
npm install

# Opción A: backend local (uvicorn en 127.0.0.1:8000)
npm run dev

# Opción B: desarrollar contra el backend desplegado en el nodo
VITE_DEV_API_TARGET=http://<nodo>:8086 npm run dev
# p. ej. VITE_DEV_API_TARGET=http://<hp-tailscale>:8086 npm run dev
```

Abre `http://localhost:5173`. Si el asistente muestra «no está disponible»,
comprueba el proxy:

```bash
curl -s http://localhost:5173/api/status   # debe devolver {"llm":"online",...}
```

> Bug 2026-10-01: el proxy apuntaba a `127.0.0.1:8010` (puerto de Rafita, no
> de CVWEB) y el chat nunca respondía en desarrollo.

## 10. Lista de comprobación de publicación

Nada de esto se ejecuta desde este documento: es la lista que se recorre
antes de dar por publicada la web (ronda 4 · "listo para publicar").

### Dominio

- [ ] Build con el dominio definitivo: `SITE_URL=https://<dominio> npm run build`.
      El build **falla** si queda `cv.tudominio.example` en `dist/index.html`,
      `dist/en/index.html`, `robots.txt` o `sitemap.xml` (los jobs de CI de
      test llevan `ALLOW_PROVISIONAL_SITE_URL=1` porque no publican nada).
- [ ] Tras el build, sin dominio provisional: `grep -r "cv.tudominio.example" dist/ | wc -l` → `0`.
- [ ] `curl -sI https://<dominio>/en` → `200` con HTML **en inglés**: el proxy
      debe servir `dist/en/index.html` (en nginx: `try_files $uri $uri/ …`;
      en el Caddy actual, `try_files` equivalente). Si cae en el fallback SPA
      devuelve la home en español y hreflang miente.
- [ ] hreflang bidireccional en ambas páginas (`/` ↔ `/en`) y `canonical`
      apuntando a sí misma.
- [ ] `robots.txt` y `sitemap.xml` con el dominio definitivo y `/en` incluido.

### Túnel y DNS

- [ ] Registro A/AAAA apuntando al nodo (o túnel `cloudflared`/Caddy si la IP
      no es pública). La respuesta del chat es **SSE**: si hay un CDN o proxy
      intermedio, `proxy_buffering off` (ver §3) o el streaming se corta.
- [ ] TLS vigente y renovación automática comprobada
      (`curl -sI https://<dominio>/ | grep -i strict-transport`).

### Cabeceras de seguridad (nginx / NPM → Advanced, o `deploy/Caddyfile`)

- [ ] `Content-Security-Policy` **sin terceros** (la web no pide nada a
      nadie: ni analítica, ni fuentes, ni iframes):

  ```
  default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
  img-src 'self' data:; font-src 'self'; connect-src 'self';
  object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
  ```

- [ ] `X-Content-Type-Options: nosniff`
- [ ] `Referrer-Policy: strict-origin-when-cross-origin`
- [ ] `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- [ ] `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- [ ] Cabeceras de cacha: `index.html` sin caché larga; `/assets/*` con
      `Cache-Control: public, max-age=31536000, immutable`.

### Healthcheck y functional

- [ ] `curl -s http://127.0.0.1:8086/api/health` → `{"status":"ok"}`
- [ ] `curl -s http://cv-web.home/api/status` → JSON con `llm` y `tier`
- [ ] Chat en streaming desde el navegador (fuentes + respuesta) y con la
      torre apagada (debe responder Dell sin errores)
- [ ] Formulario de contacto: validación, aviso de privacidad y envío real
- [ ] Descarga del PDF y conmutación ES/EN (recarga en `/en` → inglés)

### Auditoría final (antes de dar de alta el dominio)

- [ ] `npm run size` → JS inicial ≤ 140 kB gzip y chunk 3D ≤ 450 kB gzip
- [ ] Lighthouse desktop y móvil sobre el build de producción
      (a11y ≥ 95, SEO = 100, CLS < 0,05)
- [ ] axe-core: 0 violaciones críticas/serias en `/` y `/en`
- [ ] Foco por teclado en las seis escenas y en los paneles (test e2e)
- [ ] `curl -s <url> | grep -c 'id="scene-'` → `6` (contenido sin JavaScript)
- [ ] Iconos 200: `/favicon.svg`, `/icon-32.png`, `/icon-180.png`,
      `/icon-512.png`; `og-image.png` mide 1200×630
- [ ] `manifest.webmanifest` sin `curriculum-vitae.png` (iconos propios)

## 11. Despliegue automático (runner autoalojado en el Dell)

`cv-web.home` **no se actualiza sola con un push**: GitHub Actions corre en la
nube y la LAN/tailnet del nodo no es alcanzable desde ahí. Por eso el
despliegue usa un **runner autoalojado en el Dell** (el mismo patrón que ya
usaban `rufae/Rafita` y `rufae/BuenaTierra`).

| Pieza | Dónde |
|---|---|
| Workflow | `.github/workflows/deploy.yml` (push a `main` + `workflow_dispatch`) |
| Runner | `/home/server/actions-runner-cvweb`, label **`cvweb`** |
| Directorio publicado | `/home/server/proyectos/CVWEB` (el runner hace `rsync` desde su `_work`) |

En cada push a `main` (con cambios en `frontend/`, `backend/`, `Dockerfile` o
`compose.yaml`) el job: checkout → `rsync --delete` con los mismos exclusos del
§4-bis (`.env`, datos, venv, `dist`) → `./deploy/deploy-docker.sh` → verifica
`/api/health`, `/`, `/en` y `/favicon.svg` en200.

### Registrar el runner (una vez)

1. En GitHub: **Settings → Actions → Runners → New self-hosted runner** →
   Linux x64 → copia la línea `./config.sh --url … --token …`.
2. En el Dell (el binario ya está copiado en `/home/server/actions-runner-cvweb`):

   ```bash
   cd /home/server/actions-runner-cvweb
   ./config.sh --url https://github.com/rufae/CV-Web --token <TOKEN> \
     --name dell-cvweb --labels cvweb --unattended
   ```

3. Arranque: `./run.sh` en segundo plano, o como servicio si se dispone de
   `sudo` (`sudo ./svc.sh install server && sudo ./svc.sh start`).
   Sin sudo, arranque automático al reiniciar con el crontab del usuario
   `server`: `@reboot /home/server/actions-runner-cvweb/run.sh`.

### Dominio definitivo en el build

`Dockerfile` acepta `ARG SITE_URL` y `compose.yaml` lo pasa al build. Si en el
`.env` del nodo hay `SITE_URL=https://<dominio>`, el build sustituye el
placeholder en todo `dist/` y **falla si quedara**; sin la variable, solo
avisa (los builds de test no publican nada). Tras definir el dominio:

```bash
echo 'SITE_URL=https://<dominio>' >> /home/server/proyectos/CVWEB/.env
# y re-desplegar (push o deploy-docker.sh)
```
