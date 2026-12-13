import * as THREE from 'three';

/**
 * Texturas para los nodos como SPRITES: un quad orientado a cámara se
 * proyecta como círculo perfecto en cualquier off-axis, mientras que una
 * esfera en proyección perspectiva se aplasta (medido: 36×31 = 1,16 en los
 * nodos exteriores del pipeline). Se generan una vez (canvas2D) y se
 * comparten.
 */

let coreTex: THREE.Texture | null = null;
let haloTex: THREE.Texture | null = null;
let queryCoreTex: THREE.Texture | null = null;
let queryHaloTex: THREE.Texture | null = null;

function draw(size: number, paint: (ctx: CanvasRenderingContext2D, size: number) => void): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  paint(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/** Disco nítido con borde suave (núcleo del nodo). */
export function nodeCoreTexture(): THREE.Texture {
  if (coreTex === null) {
    coreTex = draw(64, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.5, 'rgba(255,255,255,1)');
      g.addColorStop(0.68, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    });
  }
  return coreTex;
}

/** Halo radial (muy suave) alrededor del núcleo. */
export function nodeHaloTexture(): THREE.Texture {
  if (haloTex === null) {
    haloTex = draw(64, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.85)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.28)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    });
  }
  return haloTex;
}

/**
 * LA CONSULTA · núcleo: blanco puro con degradado radial (centro caliente,
 * borde frío apenas cian). Sin plano de color sólido: todo es degradado.
 */
export function queryCoreTexture(): THREE.Texture {
  if (queryCoreTex === null) {
    queryCoreTex = draw(128, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.32, 'rgba(255,255,255,1)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.82)');
      g.addColorStop(0.68, 'rgba(214,240,255,0.38)');
      g.addColorStop(0.85, 'rgba(140,212,255,0.1)');
      g.addColorStop(1, 'rgba(140,212,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    });
    queryCoreTex.colorSpace = THREE.SRGBColorSpace;
  }
  return queryCoreTex;
}

/** LA CONSULTA · halo cian para additive blending (degradado, nunca disco). */
export function queryHaloTexture(): THREE.Texture {
  if (queryHaloTex === null) {
    queryHaloTex = draw(128, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(56,189,248,0.9)');
      g.addColorStop(0.22, 'rgba(56,189,248,0.42)');
      g.addColorStop(0.5, 'rgba(56,189,248,0.12)');
      g.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    });
    queryHaloTex.colorSpace = THREE.SRGBColorSpace;
  }
  return queryHaloTex;
}

/** Libera las texturas compartidas (solo al desmontar la app por completo). */
export function disposeNodeTextures(): void {
  coreTex?.dispose();
  haloTex?.dispose();
  queryCoreTex?.dispose();
  queryHaloTex?.dispose();
  coreTex = null;
  haloTex = null;
  queryCoreTex = null;
  queryHaloTex = null;
}
