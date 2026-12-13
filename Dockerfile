# syntax=docker/dockerfile:1

# ---------- Etapa 1: build del frontend (Vite + prerender) ----------
FROM node:22-bookworm-slim AS frontend-build
WORKDIR /build/frontend

# Dominio definitivo opcional: con SITE_URL el build sustituye el placeholder
# (cv.tudominio.example) en canonical/OG/JSON-LD/robots/sitemap y FALLA si
# quedara. Sin él (valor vacío) solo avisa: los builds de test no publican.
#   SITE_URL=https://midominio.tld docker compose build
ARG SITE_URL=""
ENV SITE_URL=${SITE_URL}

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
# copy-eval.mjs lee ../../eval/reports/ relativo a frontend/scripts
COPY eval/reports/ /build/eval/reports/

RUN npm run build

# ---------- Etapa 2: backend FastAPI + estáticos ----------
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app/backend
COPY backend/requirements.lock ./
RUN pip install --no-cache-dir --require-hashes -r requirements.lock

COPY backend/ /app/backend/
COPY --from=frontend-build /build/frontend/dist/ /app/frontend/dist/

# Usuario sin privilegios (nunca root en producción). El UID por defecto 1000
# coincide con el usuario del host para que el bind mount ./data sea escribible;
# ajusta con --build-arg APP_UID=<uid> si tu host usa otro.
ARG APP_UID=1000
ARG APP_GID=1000
RUN groupadd --gid "${APP_GID}" cvweb \
    && useradd --uid "${APP_UID}" --gid "${APP_GID}" --no-create-home \
         --shell /usr/sbin/nologin cvweb \
    && mkdir -p /app/backend/data /data \
    && chown -R cvweb:cvweb /app/backend/data /data

# Estado fuera de la imagen: el mount ./data:/data escribe aquí.
VOLUME ["/data"]

USER cvweb

EXPOSE 8000

# Sin `--forwarded-allow-ips *`: en la app corre ProxyHeadersMiddleware con
# TRUSTED_PROXY_IPS (127.0.0.1 + red Docker), así nadie forja X-Forwarded-For
# para saltarse el rate-limit. `--no-server-header` evita el banner `uvicorn`.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", \
     "--no-server-header"]
