---
title: ragevals — evaluación de calidad para RAG, LLM y agentes
cv_public: true
tags: [proyectos, open-source, evaluacion, rag]
updated: 2026-12-04
lang: es
---

# ragevals

Librería open source (MIT, `pip install ragevals`) para **medir si un RAG/LLM
funciona de verdad**: métricas de recuperación, rechazo y fugas reproducibles,
guardrails de entrada/salida y gates que rompen el build en CI cuando la
calidad cae. **Extraída y generalizada del framework de evaluación de este
portfolio** (dataset dorado versionado y gates de CI: recall@k, rechazo y 0 fugas).

## Qué mide

- `recall@k`, `MRR` y hit rate de la recuperación.
- `refusal recall/precision`: rechazar lo que toca sin rechazar de más.
- `leaks` con tokens canario: fugas de contenido privado.
- Agentes: tool recall/precision, similitud de trayectoria (Levenshtein),
  bucles, pasos de más y ataques bloqueados, sobre trazas Langfuse u
  OpenTelemetry.
- Catálogo embebido del OWASP LLM Top 10: 17 ataques ES/EN listos para lanzar.

## Guardrails incluidos

- `is_explicit_extraction(text)`: detecta jailbreak/extracción de prompt/PII en
  la entrada (ES/EN).
- `OutputGuard`: última barrera en streaming que bloquea fugas del canario o
  del prompt, emails/teléfonos/DNI/IBAN fuera de allowlist, URLs externas y
  Markdown peligroso.

CLI: `ragevals run --dataset ... --retriever ... --report ...` sale con código
1 si no se cumplen los gates (recall ≥ 0,9 · refusal ≥ 0,95 · 0 fugas).

Repo: https://github.com/rufae/Rag-Evals · 171 tests con CI.
