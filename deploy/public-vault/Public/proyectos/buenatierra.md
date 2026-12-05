---
title: BuenaTierra — gestión integral para obradores artesanos
cv_public: true
tags: [proyectos, cliente, gestion]
updated: 2026-12-04
lang: es
---

# BuenaTierra

Sistema de gestión para **obradores artesanos** (panaderías y similares):
producción por lotes con **trazabilidad completa** (alérgenos, consumo
preferente, ingredientes), asignación FIFO automática con control de
concurrencia verificado, preventa con rutas de reparto, facturación con series
FAC/ALB e IVA, y etiquetado de productos con generación de PDF.

- Multiusuario con roles (admin, obrador, reparto) y contraseñas seed
  **aleatorias por instalación**; cambio obligatorio en el primer acceso.
- **~100 tests**: xUnit con Testcontainers para integración real, vitest,
  Playwright (E2E) y k6 (carga).
- Stack: **.NET 9 con Clean Architecture** + React/Vite/TS + PostgreSQL +
  Collabora/QuestPDF, desplegado con Docker Compose.

Repo: https://github.com/rufae/BuenaTierra
