import { useLayoutEffect, useRef, useState } from 'react';

import { useI18n } from '@/shared/lib/i18n';

import { Reveal, SceneSection } from './SceneSection';
import { StackPanel } from './StackPanel';

const CORE = 46;
const RINGS = [
  { r: 108, key: 'daily' },
  { r: 172, key: 'projects' },
  { r: 236, key: 'learning' },
] as const;

interface OrbitNode {
  name: string;
  x: number;
  y: number;
}

/** Coloca los nombres de un anillo en el círculo (unidades del viewBox 520).
 *  Cada anillo arranca en un ángulo distinto: si todos empiezan arriba, los
 *  primeros nodos se apilan en vertical. */
function place(items: string[], ring: (typeof RINGS)[number], ringIndex: number): OrbitNode[] {
  const start = -Math.PI / 2 + ringIndex * 0.9;
  return items.map((name, i) => {
    const angle = (i / Math.max(1, items.length)) * Math.PI * 2 + start;
    const round = (v: number) => Math.round(v * 100) / 100;
    return {
      name,
      x: round(260 + Math.cos(angle) * ring.r),
      y: round(260 + Math.sin(angle) * ring.r),
    };
  });
}

/** Nombres cortos para la órbita (los largos viven en el panel). */
function shortNames(items: string[], count: number): string[] {
  return items.filter((name) => name.length <= 16).slice(0, count);
}

/**
 * Escena 4 · Stack: LA ÓRBITA ES EL CONTENIDO. Máximo 12 nodos etiquetados
 * (5 de uso diario, 4 de proyectos, 3 aprendiendo) con distancia al núcleo =
 * nivel de evidencia. El resto de tecnologías vive en el panel "Stack
 * completo", agrupadas por evidencia. El texto lleva scrim: las partículas
 * de la nube nunca se dibujan sobre él (van detrás, en el canvas z-0).
 */
/** Ángulo (grados) de un anillo para que su etiqueta no pise ninguna etiqueta
 *  de nodo ni a las otras píldoras, prefiriendo la zona inferior. Se mide el
 *  DOM real: los anchos cambian con el idioma y el viewport. */
interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function ringAngles(container: HTMLElement): number[] {
  const box = container.getBoundingClientRect();
  // Todo en coordenadas relativas al contenedor.
  const rel = (r: DOMRect): Rect => ({
    left: r.left - box.left,
    right: r.right - box.left,
    top: r.top - box.top,
    bottom: r.bottom - box.top,
  });
  const nodeRects = Array.from(container.querySelectorAll('.orbit-label')).map((el) =>
    rel(el.getBoundingClientRect()),
  );
  const pills = Array.from(container.querySelectorAll('.orbit-ring-label')).map((el) =>
    el.getBoundingClientRect(),
  );
  const intersects = (a: Rect, b: Rect) =>
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

  const chosen: number[] = [];
  const placed: Rect[] = [];
  RINGS.forEach((ring, i) => {
    const w = pills[i]?.width ?? 90;
    const h = pills[i]?.height ?? 22;
    const rectAt = (deg: number): Rect => {
      const a = (deg * Math.PI) / 180;
      const cx = box.width / 2 + Math.cos(a) * (ring.r / 520) * box.width;
      const cy = box.height / 2 + Math.sin(a) * (ring.r / 520) * box.height;
      return { left: cx - w / 2, right: cx + w / 2, top: cy - h / 2, bottom: cy + h / 2 };
    };
    let best = 90;
    let bestScore = Number.POSITIVE_INFINITY;
    for (let deg = 0; deg < 360; deg += 5) {
      const rect = rectAt(deg);
      // Fuera del contenedor (la píldora no puede salirse).
      if (rect.left < 0 || rect.right > box.width) continue;
      let score = Math.abs(deg - 90) * 0.1; // preferencia: abajo
      for (const other of [...nodeRects, ...placed]) if (intersects(rect, other)) score += 100;
      if (score < bestScore) {
        bestScore = score;
        best = deg;
      }
    }
    chosen.push(best);
    placed.push(rectAt(best));
  });
  return chosen;
}

export function StackScene() {
  const { t } = useI18n();
  const [full, setFull] = useState(false);
  const orbitRef = useRef<HTMLDivElement>(null);
  const [angles, setAngles] = useState<number[]>([90, 90, 90]);

  const daily = t.stack.groups.flatMap((group) => group.daily);
  const projects = t.stack.groups.flatMap((group) => group.projects);
  const learning = t.stack.now.learning;

  const nodes = [
    ...place(shortNames(daily, 5), RINGS[0], 0),
    ...place(shortNames(projects, 4), RINGS[1], 1),
    ...place(shortNames(learning, 3), RINGS[2], 2),
  ];

  // Recoloca las píldoras de anillo cuando cambian tamaño/idioma.
  useLayoutEffect(() => {
    const container = orbitRef.current;
    if (container === null) return undefined;
    const update = () => setAngles(ringAngles(container));
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(container);
    return () => observer.disconnect();
  }, [t]);

  return (
    <SceneSection id="scene-4" className="flex min-h-[110vh] items-start pb-28 pt-32 md:items-center md:pb-0 md:pt-0">
      <div className="w-full px-6 md:px-12">
        <div className="mx-auto max-w-[1200px]">
          <Reveal className="text-scrim">
            <p className="eyebrow mb-4">04</p>
            <h2 className="t-h2 font-bold text-foreground">{t.journey.scene4.title}</h2>
            <p className="mt-4 max-w-[62ch] t-body text-muted-foreground">{t.journey.scene4.lead}</p>
          </Reveal>

          <Reveal order={1} className="mt-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
            {/* Órbita con los nodos etiquetados (la evidencia es la distancia) */}
            <div className="text-scrim">
              <div ref={orbitRef} className="relative mx-auto w-full max-w-[520px]">
                <svg viewBox="0 0 520 520" className="h-auto w-full" aria-hidden="true">
                  {RINGS.map((ring) => (
                    <circle
                      key={ring.key}
                      cx={260}
                      cy={260}
                      r={ring.r}
                      fill="none"
                      stroke="hsl(var(--border))"
                      strokeDasharray="2 6"
                      opacity={0.6}
                    />
                  ))}
                  <circle cx={260} cy={260} r={CORE} fill="hsl(var(--accent) / 0.12)" stroke="hsl(var(--accent) / 0.5)" />
                  {nodes.map((node) => (
                    <circle
                      key={node.name}
                      cx={node.x}
                      cy={node.y}
                      r={5}
                      className="fill-accent-strong"
                      opacity={0.9}
                    />
                  ))}
                </svg>
                {/* Qué significa cada anillo, SOBRE la propia órbita (DOM: 12 px
                    reales; el texto dentro del SVG escalaría con el viewBox). */}
                {RINGS.map((ring, i) => (
                  <span
                    key={ring.key}
                    className="orbit-ring-label mono-label rounded-full border border-border bg-background/85 px-2 py-0.5 text-muted-foreground"
                    style={{
                      left: `${((260 + Math.cos((angles[i] * Math.PI) / 180) * ring.r) / 520) * 100}%`,
                      top: `${((260 + Math.sin((angles[i] * Math.PI) / 180) * ring.r) / 520) * 100}%`,
                    }}
                  >
                    {t.stack.ringLabels[i]}
                  </span>
                ))}
                {/* Núcleo: etiqueta corta que cabe en el círculo */}
                <span
                  className="orbit-core-label text-sm font-semibold text-foreground"
                  style={{ left: '50%', top: '50%' }}
                >
                  {t.stack.core}
                </span>
                {/* Etiquetas SIEMPRE visibles (DOM, 14 px fijos) */}
                {nodes.map((node) => (
                  <span
                    key={node.name}
                    className="orbit-label text-foreground"
                    style={{ left: `${node.x / 5.2}%`, top: `${node.y / 5.2}%` }}
                  >
                    {node.name}
                  </span>
                ))}
              </div>
            </div>

            {/* Acceso al stack completo */}
            <div className="text-scrim space-y-6">
              <p className="max-w-[46ch] t-body text-muted-foreground">{t.stack.lead}</p>
              <button
                type="button"
                onClick={() => setFull(true)}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-5 font-mono text-sm text-accent-strong transition-colors hover:bg-accent/20"
              >
                {t.stack.full} →
              </button>
            </div>
          </Reveal>
        </div>
      </div>

      <StackPanel open={full} onClose={() => setFull(false)} />
    </SceneSection>
  );
}
