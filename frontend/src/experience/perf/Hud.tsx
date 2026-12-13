import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';

import { framePercentile } from '../perf-stats';
import { useExperience } from '../store';

/**
 * HUD de rendimiento (`?perf=1`, Bloque 2).
 *
 * Se carga con `import()` desde SceneCanvas: es un chunk APARTE que solo se
 * pide si la URL lleva el flag, así que no entra en el bundle inicial ni se
 * ejecuta en producción sin que nadie lo pida.
 *
 * Pinta FPS, p50/p95 del fotograma, DPR efectivo, tier, draw calls y
 * triángulos (`gl.info`) cuatro veces por segundo, escribiendo el DOM por
 * ref (sin estado React por fotograma) y exponiendo `window.__perf` para
 * que los scripts de medida recogen los mismos números.
 */

export interface PerfSample {
  fps: number;
  p50: number;
  p95: number;
  dpr: number;
  tier: string;
  calls: number;
  triangles: number;
}

declare global {
  interface Window {
    __perf?: PerfSample;
  }
}

const PAINT_MS = 250;
const CSS = [
  'position:absolute',
  'left:8px',
  'top:12px',
  'z-index:60',
  'pointer-events:none',
  'padding:6px 9px',
  'border:1px solid #1e293b',
  'border-radius:6px',
  'background:rgba(5,7,13,0.85)',
  'color:#7dd3fc',
  'font:11px/1.55 ui-monospace,SFMono-Regular,monospace',
  'white-space:pre',
  'tabular-nums',
].join(';');

export default function PerfHUD() {
  const gl = useThree((state) => state.gl);
  const dpr = useThree((state) => state.viewport.dpr);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const paintAt = useRef(0);
  const tickAt = useRef(performance.now());
  const frames = useRef(0);

  useLayoutEffect(() => {
    const host = gl.domElement.parentElement;
    if (host === null) return undefined;
    const el = document.createElement('div');
    el.dataset['perf'] = 'hud';
    el.style.cssText = CSS;
    host.appendChild(el);
    hostRef.current = el;
    return () => {
      el.remove();
      hostRef.current = null;
    };
  }, [gl]);

  useFrame(() => {
    frames.current += 1;
    const now = performance.now();
    if (now - paintAt.current < PAINT_MS) return;
    const elapsed = now - tickAt.current;
    if (elapsed <= 0) return;
    paintAt.current = now;
    const fps = (frames.current * 1000) / elapsed;
    frames.current = 0;
    tickAt.current = now;

    const sample: PerfSample = {
      fps: Math.round(fps * 10) / 10,
      p50: Math.round(framePercentile(0.5) * 10) / 10,
      p95: Math.round(framePercentile(0.95) * 10) / 10,
      dpr: Math.round(dpr * 100) / 100,
      tier: useExperience.getState().quality,
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
    };
    window.__perf = sample;
    const el = hostRef.current;
    if (el !== null) {
      el.textContent =
        `FPS ${sample.fps.toFixed(1).padStart(5)}   p50 ${String(sample.p50).padStart(5)} ms\n` +
        `p95 ${String(sample.p95).padStart(5)} ms   DPR ${sample.dpr}\n` +
        `tier ${sample.tier.padEnd(6)} draw ${sample.calls}\n` +
        `tris  ${sample.triangles.toLocaleString('es-ES')}`;
    }
  });

  return null;
}
