# Checklist: comprar el dominio y publicar CVWEB

> Pasos exactos para pasar de `http://cv-web.home/` (LAN) a
> `https://tudominio.com/` en el nodo Dell, sin sorpresas.
>
> **Decisión (ADR-0005): CGNAT confirmado con iVivo → sigue la Opción A
> (Cloudflare Tunnel).** El resto de este documento aplica; ignora la Opción B
> (reenvío de puertos).

## 1. Dominio y DNS

1. Compra el dominio (Cloudflare Registrar, Porkbun o similar; evita renovaciones caras).
2. En el DNS, apunta al nodo **solo mediante proxy con tunnel** (ver ADR-0005):
   - **Opción A (recomendada con CGNAT):** Cloudflare Tunnel (`cloudflared`) en el Dell → sin abrir puertos y con TLS del borde.
   - **Opción B (IP pública/forwarding):** registro `A` a tu IP pública y `ufw allow 80,443`.
3. Sube el TTL bajo (300 s) hasta confirmar que todo funciona; luego súbelo.

## 2. TLS y proxy

- **Cloudflare Tunnel:** el TLS lo gestiona Cloudflare; el origen sigue en `127.0.0.1:8086`.
- **Caddy/NPM directo:** solicita certificado Let's Encrypt para el dominio
  (`nginx-proxy-manager` → SSL Certificate → Request a new certificate, con
  Force HTTPS). Comprueba que el SSE no se bufferea (`proxy_buffering off`).

## 3. Configuración de la app (una sola vez)

```dotenv
# .env del compose
ALLOWED_HOSTS=tudominio.com,www.tudominio.com
ALLOWED_ORIGINS=https://tudominio.com
```

Y en el frontend (build-time, horneado en `dist/`):

- `frontend/index.html`: canonical, alternates hreflang y OG/Twitter URLs.
- `frontend/public/sitemap.xml` y `robots.txt`: dominio real.
- `frontend/public/manifest.webmanifest`: `start_url` y `scope`.
- JSON-LD `Person.url`.

```bash
# Cambia todas las apariciones de cv.tudominio.example y reconstruye
grep -rl "cv.tudominio.example" frontend/ | xargs sed -i 's|cv.tudominio.example|tudominio.com|g'
docker compose up -d --build
```

## 4. Antes de reindexar: verifica los modelos

El índice se rebuild-a con `EMBED_MODEL` del `EMBED_URL`. Antes de
`ingest_public_vault.py --rebuild`:

```bash
curl -s http://<embed-host>:11434/api/tags | grep bge-m3   # debe existir
```

Si migras de modelo de embeddings (p. ej. a EmbeddingGemma-2 con prefijos de
rol, ver `docs/evaluation.md`), recuerda: reindexa desde cero y **recalibra**
`RAG_MIN_SCORE` con `eval/run_eval.py --live --calibrate`.

## 5. Verificación exterior

```bash
curl -sI https://tudominio.com/                      # 200 + HSTS
curl -s  https://tudominio.com/api/status           # {"llm":"online",...}
curl -sI https://tudominio.com/assets/$(ls frontend/dist/assets | grep '^index-.*\.css$' | head -1)  # cache inmutable
```

- Chat en streaming con fuentes (torre encendida → `tier: gpu`; apagada →
  `tier: cpu`, más lento pero funciona).
- Formulario de contacto (SMTP) y descarga del PDF.
- Tema claro/oscuro y móvil.
- Lighthouse ≥ 95 en las cuatro categorías.

## 6. Operación tras publicar

- Uptime Kuma contra `/` y `/api/health/deep`.
- `deploy/backup.sh` (o tar de `.env`, `data/` y `vault/`) programado.
- Renovación automática del certificado (NPM/Caddy lo hacen solos; tunnel, ni lo necesita).
- Si cambias de embeddings o de umbral, versiona el informe en `eval/reports/` para que el AI Lab siempre muestre el último.
