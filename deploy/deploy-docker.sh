#!/usr/bin/env bash
# Despliegue Docker en el nodo (Dell): build + arranque + verificación.
# Uso: ./deploy/deploy-docker.sh
set -euo pipefail

cd "$(dirname "$0")/.."

if [[ ! -f .env ]]; then
  echo "ERROR: falta .env en la raíz (copia backend/.env.example y rellénalo)." >&2
  exit 1
fi

docker compose up -d --build
docker compose ps

echo "--- Verificación ---"
# El puerto puede estar atado solo a la IP LAN (CVWEB_BIND_IP en .env) para
# que ni la tailnet ni los puentes Docker hablen con uvicorn: pruébala.
# Con reintentos: uvicorn tarda unos segundos en levantar tras el recreate.
BIND_IP="$(grep -E '^CVWEB_BIND_IP=' .env | cut -d= -f2- || true)"
BIND_IP="${BIND_IP:-127.0.0.1}"
curl -fsS --retry 8 --retry-delay 2 --retry-connrefused "http://${BIND_IP}:8086/api/health"
echo
curl -fsS --retry 8 --retry-delay 2 --retry-connrefused "http://${BIND_IP}:8086/api/status"
echo
