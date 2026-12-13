---
title: Proyecto CV Web
cv_public: true
tags: [proyectos]
updated: 2026-12-13
lang: es
---

# CV Web

Portfolio personal con **asistente RAG** (este sitio). El frontend es una SPA
en React, TypeScript, Vite y Tailwind CSS; el backend es una API FastAPI que
sirve el frontend compilado y el chat con RAG sobre una colección pública del
Segundo Cerebro.

Incluye **enrutado multinodo de LLM con failover** (torre GPU → nodo Dell,
solo antes del primer token) y **guardrails**: allow-list de notas públicas,
redacción de datos sensibles, sanitización de entrada, output guard y
evaluación reproducible con dataset dorado versionado como gate de CI.

Repo: https://github.com/rufae/CV-Web
