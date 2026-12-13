import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { useApiStatus } from '@/features/chat/useApiStatus';

import { chatCallActive } from './chat-call';
import { getJourney, isTravelling, type JourneyStage } from './chat-journey';
import { introProgress } from './intro';
import {
  STAGE_X,
  dellWorld,
  gpuWorld,
  layoutFit,
  pipelineGroupY,
  queryPath,
  queryPositionAt,
  stageWorld,
} from './layout';
import {
  QUERY_ATTENUATED,
  QUERY_AVOID_RADIUS,
  QUERY_CORE_PX,
  QUERY_HALO_PX,
  QUERY_MAX_CORE_PX,
  QUERY_MAX_HALO_PX,
  TEXT_SELECTOR,
  clampPx,
  spriteScaleForPx,
} from './query-overlap';
import { queryPulse } from './query-pulse';
import { query } from './query-state';
import { queryCoreTexture, queryHaloTexture } from './sprites';
import { useExperience } from './store';

/**
 * LA CONSULTA: partícula luminosa (núcleo blanco + halo cian) que es el hilo
 * conductor de toda la experiencia. Su posición ES el playhead del scroll: no
 * tiene bucle propio, solo el recorrido del viaje (más una respiración sutil
 * en la escena 0).
 *
 * Es un SPRITE billboard con `sizeAttenuation: false`: se ve como círculo
 * perfecto (nunca elipse) y su tamaño en pantalla es CONSTANTE con clamp
 * (núcleo ≤ 14 px, halo ≤ 64 px). Además evita el texto del DOM: si su rect
 * proyectado pisa un bloque de texto, se atenúa al 25 %.
 *
 * `query` es un módulo compartido (como `pointer`): Pipeline y Trajectory lo
 * leen en su `useFrame` para iluminar los nodos por los que pasa, sin
 * re-renderizar React.
 */
const CYAN = '#38bdf8';
/** Color de peligro al cortar el recorrido en guardarraíles. */
const DANGER = '#f87171';

/**
 * Punto del pipeline al que viaja la consulta según la etapa del recorrido
 * del chat. `false` cuando no hay recorrido (idle/done/error): la consulta
 * vuelve a su sitio del scroll.
 */
function journeyPoint(
  stage: JourneyStage,
  fit: number,
  groupY: number,
  branch: 'gpu' | 'cpu',
  out: THREE.Vector3,
): boolean {
  switch (stage) {
    case 'retrieval':
      out.set(...stageWorld(STAGE_X[0] as number, fit, groupY));
      return true;
    case 'guards':
      out.set(...stageWorld(STAGE_X[1] as number, fit, groupY));
      return true;
    case 'router': {
      // Se bifurca hacia el nodo que atendió (gpu / dell).
      const p = branch === 'gpu' ? gpuWorld(fit, groupY) : dellWorld(fit, groupY);
      out.set(p[0], p[1], p[2]);
      return true;
    }
    case 'response':
      out.set(...stageWorld(STAGE_X[3] as number, fit, groupY));
      return true;
    case 'refused':
      // Se corta EN guardarraíles (no llega a enrutar).
      out.set(...stageWorld(STAGE_X[1] as number, fit, groupY));
      return true;
    default:
      return false;
  }
}

/**
 * ¿El círculo proyectado (centro sx,sy radio r) pisa un bloque de texto?
 * Test EXACTO rect-círculo sobre los rects visibles del DOM: medido, un barrido
 * completo cuesta ~0,14 ms (14-26 rects en pantalla), así que no hace falta
 * aproximar por muestreo de puntos (un muestreo dejaba escapar roces de esquina).
 */
function overlapsText(sx: number, sy: number, r: number): boolean {
  for (const el of document.querySelectorAll(TEXT_SELECTOR)) {
    // En spans/li/text SVG solo cuenta si el propio elemento tiene texto.
    if (el.matches('span,li,text') && (el.textContent ?? '').trim() === '') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 1 || rect.height <= 1) continue;
    const nx = Math.max(rect.left, Math.min(sx, rect.right));
    const ny = Math.max(rect.top, Math.min(sy, rect.bottom));
    if (Math.hypot(nx - sx, ny - sy) <= r) return true;
  }
  return false;
}

export function Query() {
  // `progress` NO se suscribe: se lee con getState() dentro de useFrame
  // (Bloque 2). Un selector por fotograma re-renderizaba React en cada
  // evento de scroll; los selectores quedan solo para cambios discretos.
  const sources = useExperience((state) => state.sources);
  const status = useApiStatus(true);
  const { size, camera } = useThree();

  const groupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Sprite>(null);
  const haloRef = useRef<THREE.Sprite>(null);
  const breath = useRef(0);
  // Recorrido en vivo del chat: posición de la consulta mandada por el
  // chat (no por el scroll) mientras dura la respuesta.
  const journeyPos = useMemo(() => new THREE.Vector3(), []);
  const journeyTarget = useMemo(() => new THREE.Vector3(), []);
  const scrollPos = useMemo(() => new THREE.Vector3(), []);
  const journeyBlend = useRef(0);
  const journeyArmed = useRef(false);
  // Ancla del chat para el micro-momento del CTA (pantalla → mundo).
  const callClock = useRef(0);
  const callFound = useRef(false);
  const callScreen = useMemo(() => new THREE.Vector3(), []);
  const ndc = useMemo(() => new THREE.Vector3(), []);
  const prevSources = useRef(sources);
  const checkClock = useRef(0);
  const overlap = useRef(false);
  const attenuation = useRef(1);
  const projected = useMemo(() => new THREE.Vector3(), []);

  const fit = layoutFit(size.width, size.height);
  const groupY = pipelineGroupY(size.width);
  const branch = status?.tier === 'cpu' ? 'cpu' : 'gpu';
  const path = useMemo(() => queryPath(fit, groupY, branch), [fit, groupY, branch]);

  const core = queryCoreTexture();
  const halo = queryHaloTexture();
  const fov = (camera as THREE.PerspectiveCamera).fov ?? 55;

  // Al llegar una respuesta del chat, la consulta se enciende un instante
  // (misma integración que los chunks fuente que se iluminan en la nube).
  useEffect(() => {
    if (sources !== prevSources.current) {
      prevSources.current = sources;
      if (sources.length > 0) query.boost = 1;
    }
  }, [sources]);

  useFrame((state, delta) => {
    const progress = useExperience.getState().progress;
    queryPositionAt(path, progress, scrollPos);

    // Recorrido en vivo (chat): la consulta abandona el playhead del scroll,
    // vuela al nodo que toca y regresa al terminar (mezcla con histéresis).
    const stage = getJourney().stage;
    let travelling = isTravelling(stage) && journeyPoint(stage, fit, groupY, branch, journeyTarget);

    // Micro-momento del CTA: si no hay recorrido del chat en curso, la
    // consulta vuela hacia el ancla del chat (textarea o launcher) durante
    // 2,2 s. El destino se desempaqueta del rayo que pasa por ese píxel, así
    // que la proyección cae EXACTAMENTE sobre el chat.
    if (travelling) {
      callFound.current = false;
    } else if (chatCallActive(performance.now())) {
      callClock.current += delta;
      if (callClock.current >= 0.1) {
        callClock.current = 0;
        const anchor = document.querySelector<HTMLElement>(
          '.chat-window textarea, [data-chat-launcher]',
        );
        const rect = anchor?.getBoundingClientRect();
        if (rect !== undefined && rect.width > 0 && rect.height > 0) {
          callScreen.set(rect.left + rect.width / 2, rect.top + rect.height / 2);
          callFound.current = true;
        }
      }
      if (callFound.current) {
        ndc.set(
          (callScreen.x / size.width) * 2 - 1,
          -(callScreen.y / size.height) * 2 + 1,
          0.5,
        ).unproject(camera);
        journeyTarget.copy(ndc);
        travelling = true;
      }
    } else {
      callFound.current = false;
    }

    if (travelling) {
      if (!journeyArmed.current) {
        journeyPos.copy(scrollPos); // arranca desde donde estaba
        journeyArmed.current = true;
      }
      journeyPos.lerp(journeyTarget, 1 - Math.exp(-delta * 3));
    } else {
      journeyArmed.current = false;
    }
    const blendSpeed = travelling ? 3 : 2.5;
    journeyBlend.current = Math.min(
      1,
      Math.max(0, journeyBlend.current + (travelling ? 1 : -1) * delta * blendSpeed),
    );
    const blend = journeyBlend.current * journeyBlend.current * (3 - 2 * journeyBlend.current);
    query.pos.copy(scrollPos).lerp(journeyPos, blend);
    const refused = stage === 'refused';

    // Respiración en la escena 0 (la consulta "nace" junto al CTA).
    const inScene0 = progress < 0.12;
    breath.current += delta * (inScene0 ? 1.6 : 0);
    const pulse = inScene0 ? 1 + Math.sin(breath.current) * 0.1 : 1;

    // Pulso de "Respuesta" pedido por la escena de contacto (sin arrastrar
    // three al bundle inicial: se lee de un módulo sin dependencias).
    if (queryPulse.value > 0) {
      query.boost = Math.max(query.boost, queryPulse.value * 2);
      queryPulse.value = 0;
    }
    // Destello al recibir fuentes: sube rápido y se apaga solo.
    query.boost = Math.max(0, query.boost - delta * 1.6);
    const glow = 1 + query.boost * 0.4 + (travelling ? 0.25 : 0);

    const group = groupRef.current;
    if (group === null) return;
    // Sutil paralaje: la consulta reacciona al puntero como la cámara.
    group.position.set(
      query.pos.x + state.pointer.x * 0.12,
      query.pos.y + state.pointer.y * 0.08,
      query.pos.z,
    );

    // Intro: la consulta "nace" (crece y aparece) junto al CTA; después, 1.
    const birth = introProgress(performance.now());

    // Tamaño CONSTANTE en píxeles CSS, con clamp duro.
    const corePx = clampPx(QUERY_CORE_PX * pulse * glow * (0.35 + 0.65 * birth), QUERY_MAX_CORE_PX);
    const haloPx = clampPx(QUERY_HALO_PX * pulse * glow * (0.35 + 0.65 * birth), QUERY_MAX_HALO_PX);
    const coreScale = spriteScaleForPx(corePx, fov, size.height);
    const haloScale = spriteScaleForPx(haloPx, fov, size.height);
    if (coreRef.current !== null) coreRef.current.scale.set(coreScale, coreScale, 1);
    if (haloRef.current !== null) haloRef.current.scale.set(haloScale, haloScale, 1);

    // Proyección a pantalla y comprobación periódica de solape con texto.
    projected.copy(group.position).project(state.camera);
    const sx = (projected.x * 0.5 + 0.5) * size.width;
    const sy = (-projected.y * 0.5 + 0.5) * size.height;
    checkClock.current += delta;
    if (checkClock.current >= 0.1) {
      checkClock.current = 0;
      const onScreen =
        projected.z < 1 && sx >= 0 && sx <= size.width && sy >= 0 && sy <= size.height;
      overlap.current = onScreen && overlapsText(sx, sy, QUERY_AVOID_RADIUS);
    }

    // Atenuación al 25 % cuando pisa texto; vuelve al 100 % al salir. Rápida
    // (12/s) y con ajuste exacto al llegar: el valor nunca se queda a medias.
    const target = overlap.current ? QUERY_ATTENUATED : 1;
    attenuation.current += (target - attenuation.current) * Math.min(1, delta * 12);
    if (Math.abs(target - attenuation.current) < 0.01) attenuation.current = target;
    const alpha = attenuation.current * birth;
    // El pulso también enciende la opacidad (el tamaño está clampeado).
    const coreMat = coreRef.current?.material as THREE.SpriteMaterial | undefined;
    if (coreMat !== undefined) coreMat.opacity = Math.min(1, 0.95 + query.boost * 0.05) * alpha;
    const haloMat = haloRef.current?.material as THREE.SpriteMaterial | undefined;
    if (haloMat !== undefined) {
      haloMat.opacity = Math.min(1, 0.5 + query.boost * 0.25) * alpha;
      // Rechazo: el halo toma el color de peligro en guardarraíles.
      haloMat.color.set(refused ? DANGER : CYAN);
    }

    // Sonda de diagnóstico para los tests e2e (no se renderiza nada).
    const probe = (window.__queryProbe ??= {
      x: 0,
      y: 0,
      radius: QUERY_AVOID_RADIUS,
      corePx: 0,
      haloPx: 0,
      overlap: false,
      opacity: 1,
      boost: 0,
    });
    probe.x = Math.round(sx);
    probe.y = Math.round(sy);
    probe.corePx = Math.round(corePx * 10) / 10;
    probe.haloPx = Math.round(haloPx * 10) / 10;
    probe.overlap = overlap.current;
    probe.opacity = Math.round(alpha * 100) / 100;
    probe.boost = Math.round(query.boost * 100) / 100;
    probe.stage = stage;
  });

  return (
    <group ref={groupRef}>
      {/* Halo cian aditivo (degradado radial, sin disco sólido) */}
      <sprite ref={haloRef} renderOrder={998}>
        <spriteMaterial
          map={halo}
          color={CYAN}
          transparent
          opacity={0.5}
          depthWrite={false}
          depthTest={false}
          sizeAttenuation={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      {/* Núcleo blanco caliente */}
      <sprite ref={coreRef} renderOrder={999}>
        <spriteMaterial
          map={core}
          color="#ffffff"
          transparent
          opacity={0.95}
          depthWrite={false}
          depthTest={false}
          sizeAttenuation={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </group>
  );
}
