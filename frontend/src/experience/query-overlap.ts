/**
 * Reglas de presencia de LA CONSULTA en pantalla.
 *
 * La consulta ya no es una esfera en unidades de mundo (crecía sin control al
 * acercarse a la cámara y se aplastaba en perspectiva): es un SPRITE billboard
 * con `sizeAttenuation: false` y su escala se calcula para medir SIEMPRE los
 * mismos píxeles CSS, con clamp duro (núcleo ≤ 14 px, halo ≤ 64 px a DPR 1).
 *
 * Además, su "pie" visible no puede tapar texto del DOM: cada frame se
 * proyecta a pantalla y, periódicamente, se comprueba si cae sobre un bloque
 * de texto; si es así su opacidad baja al 25 %. Las funciones puras de este
 * módulo (escala, clamp, muestreo) se testean sin navegador.
 */

/** Tamaño base del núcleo y del halo (px CSS). */
export const QUERY_CORE_PX = 12;
export const QUERY_HALO_PX = 52;
/** Clamp duro pedido por el diseño. */
export const QUERY_MAX_CORE_PX = 14;
export const QUERY_MAX_HALO_PX = 64;
/** Radio de muestreo alrededor del centro para detectar texto debajo. */
export const QUERY_AVOID_RADIUS = 14;
/** Opacidad cuando la consulta cae sobre texto. */
export const QUERY_ATTENUATED = 0.25;

export function clampPx(px: number, max: number): number {
  return Math.min(max, Math.max(0, px));
}

/**
 * Escala del sprite para medir `px` en pantalla con `sizeAttenuation: false`.
 * En ese modo three cancela la división perspectiva multiplicando por la
 * distancia, así que el tamaño final solo depende del alto del viewport y del
 * fov: `px = s · height / (2·tan(fov/2))`.
 */
export function spriteScaleForPx(px: number, fovDeg: number, viewportHeight: number): number {
  if (viewportHeight <= 0) return 0;
  const tan = Math.tan((fovDeg * Math.PI) / 360);
  return (px * 2 * tan) / viewportHeight;
}

/** Elementos que cuentan como "texto" para la evitación. */
export const TEXT_SELECTOR =
  'h1,h2,h3,h4,p,a,button,label,input,textarea,select,li,blockquote,time,span,code,strong,em,small,text';

/** Sonda de diagnóstico (la leen los tests e2e; minúscula y de solo lectura). */
export interface QueryProbe {
  x: number;
  y: number;
  radius: number;
  corePx: number;
  haloPx: number;
  overlap: boolean;
  opacity: number;
  /** Destello actual (pulso de respuesta / fuentes del chat). */
  boost: number;
  /** Etapa del recorrido en vivo del chat (diagnóstico e2e). */
  stage?: string;
}

declare global {
  interface Window {
    __queryProbe?: QueryProbe;
  }
}
