# docs/design.md — CVWEB · Diseño vigente

Única fuente de verdad del diseño de la experiencia. Sustituye a `design.md`
(v1 de Figma), `new-design.md` (v2 en secciones) y `plan.md`, archivados en
`docs/archive/`. Todo lo que no esté aquí se considera no vigente.

---

## 1. Concepto

**El viaje de una consulta.** El scroll es la línea de tiempo de una pregunta
real que recorre el pipeline del asistente: recuperación → guardarraíles →
router GPU/Dell → respuesta. No es un CV con secciones: es una demo
recorrible. La web **es** la prueba del trabajo (Rafita funciona en directo,
sus métricas son reales y se pueden retar).

**La consulta es visible**: una partícula luminosa (núcleo blanco + halo
cian) es el hilo conductor de TODA la experiencia (`Query.tsx`). Su posición
es el playhead del scroll: nace junto al CTA (escena 0, respirando),
atraviesa la constelación (escena 1), recorre los cuatro nodos del pipeline y
se bifurca en el router hacia el nodo que atendió la última petición
(`/api/status`), sigue el hilo de trayectoria (escena 3) y converge en la
señal de contacto (escena 5). Los nodos por los que pasa se encienden y se
atenúan después. Sin bucles decorativos: todo lo mueve el scroll. En modo
simple/reduced-motion la consulta queda fija en un fotograma del póster y el
pipeline se muestra completo (SVG estático).

Principios derivados:

- El scroll manda: una única escena 3D persistente detrás de DOM semántico.
- Cada escena = pantalla completa = **un titular + una línea**. El detalle va
  en paneles, nunca en la escena.
- La máquina es la evidencia: cifras vivas (`/api/status`), no adjetivos.
- Cero terceros, cero cookies, ES/EN completos, accesible por teclado.

## 2. Escenas

Una sección `h-screen` por escena (`scene-0` … `scene-5`). La cámara se alinea
con la sección centrada; el nav y el titular siguen la misma escena activa.

| # | id | Escena | Intensidad | Contenido (DOM) | Composición |
|---|----|--------|------------|-----------------|-------------|
| 0 | `scene-0` | Arranque | 1 | Nombre, rol, CTA "Hablar con Rafita" | Nube con clústeres legibles (densidad + profundidad) y la consulta junto al CTA |
| 1 | `scene-1` | Proyectos | 2 | Titular + línea; detalle en panel | Constelación de 5 nodos: anillo de 44 px EN el vértice del hilo, nombre SIEMPRE visible + tipo debajo (origen único `VERTICES`) |
| 2 | `scene-2` | AI Lab | 3 | Cifras + fuente (n, fecha, umbrales en panel) + estado del router | Franja de cifras arriba; grafo etiquetado (4 nodos + GPU/Dell) abajo; nodos = sprites (círculos perfectos) |
| 3 | `scene-3` | Trayectoria | 2 | Titular + línea; hitos en panel | Hilo DOM a la izquierda + hilo de luz 3D a la derecha; los nodos 3D caen a la altura de SU entrada (desfase ≤ 7 px) y se resaltan con hover/foco/centro |
| 4 | `scene-4` | Stack | 2 | Titular + línea + botón al panel | LA ÓRBITA ES EL CONTENIDO: ≤12 nodos etiquetados, distancia = evidencia; el resto (53 chips) vive en el panel "Stack completo" |
| 5 | `scene-5` | Contacto | 1 | Formulario + enlaces + aviso de privacidad | Respiración visual: señal pequeña con halo, campos claros, nota que abre el panel de privacidad |

Intensidad 0 = silencio, 3 = densa. La escena 2 es la única densa: concentra
cifras, fuentes y grafo. La 5 respira (mucho aire, tres bloques tranquilos).

Reglas por escena:

- Máximo **1 titular + 1 línea** visibles; el resto vive en paneles.
- El canvas es decorativo: `aria-hidden`, luminancia < 0,12 sobre el texto.
- Sin WebGL / `prefers-reduced-motion` / "Ver versión simple": se sirve el
  póster estático con el **mismo contenido**, sin canvas ni Lenis.

### Ritmo del scroll

- **Escena activa = sección centrada**: `progressFromCenters` deriva escena y
  progreso de los centros del DOM (`src/experience/scene-progress.ts`, con
  test). Nav, marcadores, titular y cámara cuentan lo mismo.
- **Beats de entrada**: cada transición mueve como mucho **3 grupos** con
  retardo escalonado (0 / 120 / 240 ms) — el titular entra primero
  (`SceneSection` + `Reveal`).
- **Objetos 3D por ventana**: cada grafo se muestra solo en su escena con
  fade de opacidad (`fade.ts`); la cámara atraviesa el eje Z y sin ventana los
  objetos se colarían en escenas vecinas.
- **Progreso**: barra de 2 px en el borde superior (solo `scaleX`) y
  marcadores de escena clicables en desktop (enlaces reales, `aria-current`,
  foco visible, target 44 px).

### Reglas de etiquetas

- Etiqueta visible = **nombre corto** (proyecto, tecnología, nodo); el título
  largo vive en `aria-label` y en el panel. Nunca solo hover/foco: el nombre
  está siempre en pantalla y el foco lo reforzaba antes.
- Los nodos de la constelación usan un **único origen de coordenadas**
  (`VERTICES`): el hilo SVG y los marcadores se derivan del mismo vector; el
  anillo de 44 px se centra en el vértice (test e2e < 4px en 4 tamaños).
- Etiquetas del grafo 3D: DOM propio (`WorldLabels`), 12 px, escalonadas en
  dos filas en móvil; sin etiquetas redundantes si el estado ya las nombra.
- Fechas y cifras: de `facts.json` / `eval-reports` / `/api/status`. El
  contenido no duplica fechas (test que lo vigila junto a las cifras).

## 3. Tokens de color

Definidos en `frontend/src/index.css` como variables HSL. La experiencia es
siempre oscura (`.dark` forzado por la app); el tema claro solo existe para la
versión estática/simple.

### Tema oscuro (experiencia)

| Token | Valor | Uso |
|---|---|---|
| `--background` | `222 30% 4%` | Fondo del lienzo |
| `--surface` / `--surface-subtle` | `222 26% 7%` / `222 24% 10%` | Paneles, chips |
| `--foreground` | `214 22% 96%` | Texto principal |
| `--muted-foreground` | `216 16% 60%` | Texto secundario |
| `--accent` / `--accent-strong` | `190 92% 56%` / `188 100% 66%` | Único acento: cian |
| `--accent-soft` | `192 55% 15%` | Fondos de acento |
| `--border` | `222 18% 17%` | Bordes |
| `--success` / `--warning` / `--danger` | `152 65% 52%` / `40 90% 58%` / `0 78% 62%` | Estados del sistema |

### Tema claro (versión estática/simple)

| Token | Valor | Uso |
|---|---|---|
| `--background` | `0 0% 100%` | Fondo |
| `--foreground` | `222 30% 12%` | Texto principal |
| `--accent-strong` | `190 78% 32%` | Acento (contraste ≥ 4,5:1) |
| `--border` | `217 16% 89%` | Bordes |

Reglas:

- **Cian = único acento.** Ningún otro color decorativo.
- Contraste mínimo: H1 ≥ 7:1, texto secundario ≥ 4,5:1 **sobre el fondo real**
  (muestreado con la nube detrás, no sobre el token).
- La nube del canvas no puede superponerse a un número o texto.

## 4. Tipografía

Escala de **5 roles** (implementada como clases `.t-*` en `global.css`):

| Rol | Clase | Fuente | Tamaño | Uso |
|---|---|---|---|---|
| Display | `.t-display` | Inter Variable | `clamp(2.75rem, 1.5rem+6vw, 6rem)`, `lh 1`, `tracking -0.03em` | Solo el H1 del arranque |
| H2 | `.t-h2` / `.t-h2-sm` | Inter Variable | escena `clamp(2rem, 1.2rem+3.5vw, 3.75rem)` · panel 20–24 px | Títulos de escena y de panel |
| Cuerpo | `.t-body` | Inter Variable | 16 px móvil / 18 px ≥768 px, `lh 1.6`, ≤ 62 caracteres/línea | Leads y prosa |
| Cuerpo pequeño | `.t-body-sm` | Inter Variable | 14 px, `lh 1.55` | Filas de datos, notas, UI compacta |
| Mono técnico | `.t-mono` / `.eyebrow` / `.mono-label` / `.t-figure` | JetBrains Mono Variable | etiquetas 12 px · cifras `clamp(2.5rem, 1.5rem+4vw, 4.5rem)` tabulares | Cifras, etiquetas de pipeline, eyebrows, fuentes del chat |

- Mono **solo** para cifras, etiquetas de pipeline, eyebrows y fuentes del chat.
- Eyebrows: `tracking 0,04em`, uppercase solo en etiquetas de ≤ 3 palabras.
- Ningún texto por debajo de **12 px**; el cuerpo nunca baja de **16 px** en
  móvil. Los campos de formulario van a 16 px (evita el zoom de iOS).
- Contraste medido sobre el **fondo real muestreado** (con la nube detrás):
  H1 **18,4:1** (mínimo 7:1) · texto secundario **6,7:1** (mínimo 4,5:1). Incluso
  con la nube al máximo permitido (luminancia 0,12) no bajan de 14,8:1 y 5,6:1.
- Fuentes autoalojadas (`@fontsource-variable/inter`,
  `@fontsource-variable/jetbrains-mono`): cero peticiones a terceros.

## 5. Motion

- **Cámara**: amortiguado con `maath/damp3`, `smoothTime 0,5 s` (≈ 500 ms hasta
  el waypoint de cada escena: transiciones dentro de la franja 400–700 ms).
  No se sustituye por transiciones CSS.
- **Easing de UI único**: `cubic-bezier(.2, .7, .1, 1)` (Tailwind y framer).
- **Duraciones**: hover/focus 150 ms · UI (paneles, entradas) 200–300 ms ·
  entre escenas 400–700 ms (reveal 500 ms + cámara 500 ms).
- Solo `transform` y `opacity` animados en el DOM: la lista de propiedades de
  `transition` de Tailwind excluye `filter` y `backdrop-filter`, y el pulso del
  launcher pasó de `box-shadow` a `scale` + `opacity`.
- Máximo **3 elementos en movimiento simultáneo** por transición; cada
  transición tiene un "beat" (algo entra o sale antes que el resto).
- Movimiento ambiental de la nube: `uTime * 0.06` en el shader — solo cambia
  el **1,62 % del encuadre cada 3 s** (medido sobre capturas): no compite con
  el titular.
- `prefers-reduced-motion`: la escena se sirve **estática y completa** (póster,
  sin canvas, sin Lenis): verificado — 6/6 escenas visibles y 0 errores.
- Paneles: con un panel abierto la rueda desplaza el panel, no la escena
  (`data-lenis-prevent` + Lenis en pausa); al cerrar se conserva la posición.
  Verificado: fondo inmutable y panel con scroll interno completo.

## 6. Presupuestos de rendimiento (contrato)

| Métrica | Presupuesto | Medición (GPU real) |
|---|---|---|
| JS inicial (sin chat) | ≤ 140 kB gzip | 104,7 kB (`npm run size`) |
| Chunk 3D (`SceneCanvas`) | ≤ 450 kB gzip | 301 kB |
| Chunk del chat | ≤ 60 kB gzip | 47,5 kB |
| CLS | < 0,05 | 0,001–0,002 |
| Lighthouse desktop | ≥ 90 | 92–96 (5 lanzamientos) |
| Lighthouse móvil | ≥ 85 | 90 mediana (rango 79–96) |
| LCP | = el H1 del DOM prerenderizado | 243 ms desktop / 0,9–1,6 s móvil |
| TBT | sin presupuesto propio | 169–235 ms desktop · 245–881 ms móvil |

Comparativa con el commit `005463a` (la medición anterior: 100 desktop / 88
móvil): la experiencia gana interacción real (marcadores, beats, etiquetas de
pipeline, estados en vivo) a costa de ±50 ms de TBT en desktop; ambos
presupuestos siguen cumplidos. La varianza móvil procede de cuándo cae la
carga del chunk 3D dentro de la ventana de medición (idle ≤ 4 s).

- El chunk 3D se carga en `requestIdleCallback` tras el primer pintado; el
  bloom está **apagado por defecto** (`?bloom=1` lo activa).
- La nube de puntos se construye **una vez** (25k) y el tier decide cuántos
  dibuja (`setDrawRange`): degradar por FPS < 45 no reconstruye nada. El
  `PerformanceMonitor` no degrada durante los primeros 5 s (ruido de carga).
- Render en pausa con la pestaña oculta; DPR limitado por tier (2 / 1,5 / 1).
- Si se pierde el contexto WebGL se intenta restaurar y, si no vuelve en 3 s,
  cae a modo estático (póster) sin romper la página.
- Geometrías y materiales creados a mano se disponen al desmontar (nube y
  convergencia); listeners de scroll, resize, puntero y Lenis se limpian.
- Chat: si la respuesta supera **72 s**, la UI muestra estado claro con
  "Reintentar" (nunca un spinner mudo).
- El diccionario EN se carga bajo demanda: quien navega en ES no lo descarga.
- Medición local con Chrome + GPU real, `--preset=desktop` para desktop y
  preset por defecto (throttling 4×) para móvil. El CI de GitHub (sin GPU,
  SwiftShader) vigila un suelo más laxo: ver `lighthouserc.js`.

## 7. Fuentes de datos (números nunca a mano)

| Fuente | Contenido | Consumidores |
|---|---|---|
| `frontend/src/content/facts.json` | Experiencia, formación y skills (derivado del vault; sin perfiles ni proyectos: esos viven en `content/es\|en.ts`) | Escena Trayectoria, `{{capstone}}`, test de coherencia del stack |
| `eval/reports/<fecha>.json` → `/eval-latest.json` | recall@5, rechazo, fugas, inyecciones (n y fecha) | AI Lab |
| `/api/status` | Estado de proveedores, latencia p50 (≥ 20 muestras) | AI Lab, chat |

Regla: ningún número publicado se escribe a mano en un componente. Las
latencias solo se muestran con ≥ 20 muestras (un p50 de 1 muestra no es un p50).

## 8. Decisiones descartadas

| Decisión | Motivo del descarte |
|---|---|
| GSAP (+ ScrollTrigger) | Solo movía el ticker de Lenis: rAF puro lo sustituye, −27 kB |
| Bloom por defecto | ~600 ms de hilo principal y Lighthouse 100→72; hoy solo `?bloom=1` |
| `createRoot` sobre HTML prerenderizado | Borraba el HTML y perdía el LCP; hoy `hydrateRoot` + renderer moderno |
| `renderToStaticMarkup` (renderer legacy) | Emite atributos distintos al cliente → #418; hoy `renderToPipeableStream` |
| Diccionario EN en el bundle inicial | −21 kB y TBT móvil 1068→466 ms bajo demanda |
| `r3f-perf` / `leva` | Herramientas dev sin uso; medido con Playwright |
| v1 Figma (CV en secciones) y v2 (portfolio en secciones) | Sustituidas por la experiencia guiada por scroll; ver `docs/archive/` |
| Cuatro librerías de terceros (analítica) | Conflicto con "cero terceros" y privacidad |
| Acento azul único de v1 | Revisado en v2; hoy el acento es cian y único |
| `drei/Html` para etiquetas 3D | Perdía los hijos de la primera instancia (createRoot externo); ahora hay `WorldLabels` propio (DOM + proyección) |
| Nodos como esferas | En proyección se aplastan off-axis (medido 36×31); ahora son sprites (círculos perfectos) |
| Opacidad de nodos vía `userData` | Dos escritores pisaban el valor (fade vs. nodos); ahora hay UN escritor por material y el fade se multiplica |
| Chips de stack en la escena | ~40 chips rompían "1 titular + 1 línea"; la órbita (≤12) es el contenido y el resto vive en el panel |
| Nav en mono mayúsculas con 0,08em | Cansaba la lectura: sin uppercase (solo eyebrows) y tracking 0,02em |
| ES/EN como bloque cian de 44 px | Competía con el titular: control segmentado discreto + enlace secundario para la versión simple |
| Fechas en `content/` | Segunda fuente divergente (decía otros años); ahora solo `facts.json` (vault → build_facts.py) |
| Línea de umbrales larga bajo las cifras | Ocupaba 3 líneas en móvil: ahora "n · fecha · ver umbrales" y los umbrales en el panel |
| Email en texto plano en el HTML | Se ensambla tras montar (0 apariciones en `dist/index.html`) + botón "Copiar" |

## 9. Accesibilidad e i18n

- Un `h1` y un `h2` por escena, landmarks y enlaces reales; canvas `aria-hidden`.
- Navegación completa por teclado: nav, marcadores de escena, paneles
  (foco atrapado, Escape, clic fuera, devolución del foco), chat y formulario.
- Targets ≥ 44 px en táctil; nada accesible solo por hover.
- ES (default) y EN completos, sin cadenas mezcladas; cambiar idioma no
  reinicia el scroll. El idioma se detecta y recuerda.
