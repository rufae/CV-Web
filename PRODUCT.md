# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primario — Reclutador/a o hiring manager**: evalúa en ~60 segundos si Rafael encaja como ingeniero de IA aplicada. Busca credibilidad, rigor y algo memorable.
- **Secundario — Cliente potencial**: decide si encargarle un proyecto de IA (idea → producción).
- **Secundario — Pares técnicos**: juzgan el rigor (arquitectura, evaluación, decisiones).

## Product Purpose

Portfolio personal de Rafael Castaño que **demuestra** —no afirma— que es un **AI Engineer & Full Stack Developer**: diseña, evalúa y despliega sistemas con LLM, RAG y agentes, de la idea al despliegue, con privacidad por diseño.

## Positioning

El mecanismo que ningún portfolio vecino puede copiar: **la web es la demo**. El visitante puede hablar con **Rafita** (su asistente segundo-cerebro, funcionando en directo), ver sus métricas de evaluación reales (las del informe más reciente de `eval/reports/`, copiado en build a `/eval-latest.json`) y **intentar romperlo** (rechazo honesto a la vista). La prueba es el producto; la persona, el creador.

## Operating Context

- Despliegue **self-hosted**: nodo Dell (Docker + nginx-proxy-manager), inferencia local con **router de proveedores** (torre GPU de día, nodo Dell en respaldo), embeddings `bge-m3`, todo por Tailscale (sin puertos abiertos a internet).
- RAG sobre la carpeta **pública** de su bóveda Obsidian, montada en solo lectura.
- **Cero terceros**: tipografías y recursos autoalojados, sin cookies de seguimiento ni analítica. Idiomas **ES (default) / EN**.
- Operación verificada: backend **FastAPI** (Python) + frontend **React 19 / Vite / TypeScript / Tailwind** con la experiencia en **three + @react-three/fiber** (scroll guiado por **Lenis**, estado con **zustand**); chat SSE; formulario de contacto; feedback anónimo; evaluación reproducible como **gate de CI**.

## Capabilities and Constraints

- La evaluación es un contrato: si no pasa el gate, no se publica.
- Rendimiento: presupuestos de bundle y métricas definidos y medidos en `docs/design.md` §6 (JS inicial, chunk 3D, CLS, Lighthouse). WebGL con fallback estático completo y `prefers-reduced-motion`.
- Accesibilidad AA (contraste, base ≥16 px, skip-link, aria, focus trap, `lang` por idioma).
- **Decisiones abiertas**: analítica (ninguna por privacidad; Umami/Plausible autoalojado como opción futura) · actualizar el PDF del CV · dominio definitivo (configurable con la variable de build **`SITE_URL`**, documentada en `frontend/.env.example`; sin definir, el build conserva un placeholder).

## Brand Commitments

- **Rafita es el protagonista**; Rafael, su creador (confirmado por el usuario).
- Honestidad primero: el rechazo, los límites y el tier (GPU/CPU) se muestran abiertamente.
- "Medible antes que adjetivo": cada afirmación respaldada por algo inspeccionable.
- Privacidad como requisito de diseño, no añadido.
- Nota: la regla previa "un solo acento azul" fue una decisión de diseño anterior; el rediseño de mundo visual puede revisarla (no es un compromiso de producto).

## Evidence on Hand

- Métricas reales de evaluación en `eval/reports/` (el informe más reciente se sirve como `/eval-latest.json`: recall@5, rechazo fuera de dominio, fugas, inyecciones) y gates en CI; nunca escritas a mano en la interfaz.
- Proyectos con caso completo (problema/construido/resultados/decisiones/aprendizajes) y repositorio público: Rafita, gemelo digital del sitio (CV-Web), ragevals, Servibot (TFM) y Fidelity-Loyalty; J.A.R.V.I.S, AIO y automation-kit como repos secundarios. El copy vive en `frontend/src/content/es|en.ts` y los datos estructurados (experiencia, formación, skills) en `frontend/src/content/facts.json`.
- Formación: DAM (nota media 9,2, 2022-2025) + Máster "Desarrollador 10X con IA" (IIA, 2026) mapeado a proyectos; certificaciones (AWS Introduction to Generative AI; "Crea tu propia aplicación con IA" — Nuclio); idiomas: Español (nativo) e Inglés (avanzado).
- Assets: foto `RAFAEL.png`, `architecture.svg`, PDF CV (`curriculum-vitae.pdf`, posiblemente desactualizado), diagramas de proyectos parciales (`rag`, `twin`, `servibot`, `ragevals`).
- **Ausencias que no se deben fabricar**: testimonios, casos de clientes con nombres, benchmarks externos.

## Product Principles

1. **Probar, no prometer**: cada afirmación tiene un botón, una métrica o un repositorio detrás.
2. **La máquina es la evidencia, no el truco**: Rafita funciona, se mide y se puede retar.
3. **La persona no se entierra bajo la máquina**: el creador y su historia cierran el arco.
4. **El primer minuto gana al reclutador; el resto recompensa al curioso.**
5. **Privacidad y honestidad como firma**, no como letra pequeña.

## Accessibility & Inclusion

AA, `prefers-reduced-motion` respetado en toda animación, navegación por teclado, ES/EN completos, recursos autoalojados.
