---
title: automation-kit — workflows n8n listos para producción
cv_public: true
tags: [proyectos, open-source, n8n, automatizacion]
updated: 2026-12-04
lang: es
---

# automation-kit

Kit de **convenciones + validadores + plantillas** para automatizaciones n8n
en producción (MIT). Las reglas no son letra muerta: **un test las verifica** y
rompe el build en CI si un workflow las incumple.

Las 7 reglas: reintentos `retryOnFail` 3× con backoff, `options.timeout` en
cada HTTP, `onError: continueRegularOutput` hacia servicios ajenos, sub-workflows
por marcador `__SUB__`, un único punto por responsabilidad,
`settings.errorWorkflow` hacia el sub de errores e informe de ejecución.

**Extraído de la plataforma de automatización que opera Rafita en producción**
(17 workflows: briefing diario, inbox zero, radar de IA, CRM…).

Repo: https://github.com/rufae/automation-kit
