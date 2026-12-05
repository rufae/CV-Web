---
title: J.A.R.V.I.S — asistente local voice-first para Ubuntu
cv_public: true
tags: [proyectos, ia, voz]
updated: 2026-12-04
lang: es
---

# J.A.R.V.I.S

Asistente de IA local para Ubuntu Linux, **voice-first y offline**: wake word
(por doble chasquido o palabra), VAD adaptativo y pila de voz conectable
(faster-whisper o Vosk para STT; Kokoro, Piper o pyttsx3 para TTS).

- Núcleo agéntico por capas y dirigido por eventos: parser de intenciones →
  registro de comandos → planner/executor con trazas de herramientas.
- Ollama como orquestador con fallback determinista si el modelo no está.
- Automatización de escritorio (ventanas, tecleo, atajos), herramientas de
  ficheros con raíces permitidas, integración con Google Workspace y memoria
  SQLite persistente.
- Cola de tareas en segundo plano con reintentos y avisos hablados de éxito o
  fallo.
- 63 tests (pytest) con ruff y CI en cada push.

Repo: https://github.com/rufae/J.A.R.V.I.S
