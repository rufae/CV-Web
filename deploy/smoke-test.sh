#!/usr/bin/env bash
# Smoke test post-despliegue de CVWEB: comprueba backend, embedder, LLM y chat.
# Uso: ./deploy/smoke-test.sh [base_url]
#   base_url por defecto http://127.0.0.1:8086 (o http://127.0.0.1:8000 en local)
# Sale con código != 0 si algún chequeo falla (para CI/monitorización).
set -uo pipefail

# URL base: la que se pase, o la primera que responda entre las habituales.
BASE="${1:-}"
if [ -z "$BASE" ]; then
  for candidate in http://127.0.0.1:8086 http://192.168.1.121:8086 http://127.0.0.1:8000; do
    if curl -fsS -m 5 "$candidate/api/health" >/dev/null 2>&1; then
      BASE="$candidate"
      break
    fi
  done
fi
BASE="${BASE:-http://127.0.0.1:8000}"

FAIL=0
check() {
  local name="$1" ok="$2" detail="${3:-}"
  if [ "$ok" = "1" ]; then
    printf '  ✓ %-34s %s\n' "$name" "$detail"
  else
    printf '  ✗ %-34s %s\n' "$name" "$detail"
    FAIL=1
  fi
}

echo "Smoke test CVWEB → $BASE"

# 1) Backend vivo
H=$(curl -fsS -m 8 "$BASE/api/health" 2>/dev/null)
check "backend /api/health" "$([ -n "$H" ] && echo 1 || echo 0)" "$H"

# 2) Estado LLM (online + proveedores)
S=$(curl -fsS -m 8 "$BASE/api/status" 2>/dev/null)
LLM_OK=$(echo "$S" | grep -q '"llm":"online"' && echo 1 || echo 0)
TIER=$(echo "$S" | grep -o '"tier":"[^"]*"' | cut -d'"' -f4)
check "estado LLM online" "$LLM_OK" "tier=$TIER"

# 3) Embedder accesible y con bge-m3 (si no, TODO chat da 503)
EMBED_URL=$(grep -E '^EMBED_URL=' .env 2>/dev/null | cut -d= -f2-)
EMBED_URL="${EMBED_URL:-http://127.0.0.1:11436}"
EMB_OK=$(curl -fsS -m 8 "$EMBED_URL/api/tags" 2>/dev/null | grep -q 'bge-m3' && echo 1 || echo 0)
check "embedder (bge-m3)" "$EMB_OK" "$EMBED_URL"

# 4) LLM accesible con su modelo
LLM_URL=$(grep -E '^LLM_DELL_URL=' .env 2>/dev/null | cut -d= -f2-)
LLM_URL="${LLM_URL:-http://127.0.0.1:11434}"
LLM_OK2=$(curl -fsS -m 8 "$LLM_URL/api/tags" 2>/dev/null | grep -qE 'gemma4|qwen|gpt-oss' && echo 1 || echo 0)
check "LLM accesible" "$LLM_OK2" "$LLM_URL"

# 5) Chat end-to-end: pide fuentes y no devuelve error (puede tardar en CPU)
CHAT=$(curl -sN --max-time 120 -X POST -H "Content-Type: application/json" \
  -d '{"message":"¿Qué proyectos de IA ha desarrollado?"}' "$BASE/api/chat" 2>/dev/null | head -c 1200)
if echo "$CHAT" | grep -q 'event: sources'; then
  check "chat end-to-end (fuentes)" 1 "SSE con sources"
elif echo "$CHAT" | grep -q 'event: refusal'; then
  check "chat end-to-end (fuentes)" 1 "rechazo honesto (sin fuentes relevantes)"
elif echo "$CHAT" | grep -q 'provider_unavailable'; then
  check "chat end-to-end (fuentes)" 0 "provider_unavailable → revisa embedder/LLM"
else
  check "chat end-to-end (fuentes)" 0 "respuesta inesperada: $(echo "$CHAT" | head -c 120)"
fi

echo
if [ "$FAIL" = "0" ]; then
  echo "SMOKE TEST: PASS"
else
  echo "SMOKE TEST: FAIL"
fi
exit "$FAIL"
