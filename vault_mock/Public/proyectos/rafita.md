---
title: Proyecto Rafita
cv_public: true
tags: [proyectos, ia, asistente]
updated: 2026-12-04
lang: es
---

# Rafita

**Asistente Virtual Privado** que convierte la bóveda de Obsidian en un segundo
cerebro: 100 % local, sin nube, sin telemetría y sin fugas de datos. Licencia
AGPL-3.0.

## Qué hace

- **Chat en Telegram, web PWA y llamada de voz en tiempo real**, con el mismo
  cerebro en los tres canales. Voz con Whisper large-v3 (GPU con fallback
  local), VAD adaptativo anti-ruido, barge-in y TTS local (Piper/Kokoro).
- **48 herramientas** que el modelo decide invocar por sí solo: eventos,
  alertas, finanzas, contactos, correo, Google Calendar/Drive/Gmail/Tasks,
  búsqueda web, bóveda, CRM, grafo de conocimiento, automatizaciones n8n con
  permisos, backups bajo demanda y exportaciones RGPD.
- **Segundo cerebro (RAG)**: búsqueda híbrida (léxico + entidades + embeddings
  con EmbeddingGemma-2 y prefijos de rol) con citas `[S1]` y enlace
  `obsidian://` a la nota de origen, grafo de conocimiento con relaciones
  tipadas y reindexado en vivo por watchdog.
- **Reuniones tipo NotebookLM**: graba micro o pestaña, transcribe, diariza
  hablantes y genera resumen ejecutivo con tareas.
- **Automatizaciones n8n**: 17 workflows versionados (briefing matutino, inbox
  zero, radar de IA, CRM…) con reintentos, timeouts y fallo controlado.
- **Backups restic cifrados** con verificación, restore-drill mensual y copia
  bajo demanda.

## Calidad medida

- **2.020 tests** en CI con cobertura **90,5 %**, mypy + ruff y CI con gitleaks
  y pip-audit.
- **Tool-calling 46/46 (100 %)** con el thinking desactivado
  (`reasoning_effort=none`); con él activo, gemma4:12b fallaba la mitad.
- **RAG en español**: MRR 0,579 con EmbeddingGemma-2 y prefijos de rol frente a
  0,304 de bge-m3 (64 consultas reales); medición histórica con bge-m3:
  recall@3 1,0 y MRR@5 0,98 en 36 casos.
- **Honestidad determinista**: guardias que impiden decir «he creado el
  evento» si ninguna herramienta lo hizo.

## Arquitectura

Nodo de aplicación (agente + ChromaDB + bóveda + web) y nodo de IA (Ollama GPU
en la torre con failover automático a CPU en el Dell, con circuit breaker
propio). Todo por Tailscale; el LLM nunca se expone.

Repo: https://github.com/rufae/Rafita
