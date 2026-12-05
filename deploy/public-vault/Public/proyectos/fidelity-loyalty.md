---
title: fidelity-loyalty — SaaS de fidelización multiempresa
cv_public: true
tags: [proyectos, saas, rgpd]
updated: 2026-12-04
lang: es
---

# fidelity-loyalty (LocalAI Fidelity)

Plataforma **SaaS multiempresa de fidelización digital** para pequeños
negocios: programa de sellos, tarjeta digital con QR personal, suma y canjeo
idempotente en el mostrador, y etiquetas NFC/QR neutrales que llevan a la ficha
oficial de reseñas de Google (sin filtrar por satisfacción ni incentivos, por
diseño).

- **El backend es la fuente de verdad**: cada operación auditable, idempotente
  y autorizada; la tarjeta (web o Wallet) es una representación sincronizada.
- **Aislamiento multiempresa verificado**, auth fail-closed y RGPD con
  exportación/borrado; 8 ADRs documentan las decisiones.
- Emisión de pases Apple Wallet y Google Wallet implementada en código.
- **259 tests backend + 46 frontend + 14 E2E, cero vulnerabilidades.**
- Stack: Next.js + FastAPI + PostgreSQL.

Repo: https://github.com/rufae/fidelity-loyalty
