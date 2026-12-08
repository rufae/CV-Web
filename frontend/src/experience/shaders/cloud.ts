/**
 * Shader de la nube de embeddings: `THREE.Points` con un material propio.
 * Cada partícula tiene cluster (constelación), activo (iluminado por el RAG)
 * y semilla. Movimiento ambiental lento (< 0,05 rad/s), tamaño por distancia.
 */

export const cloudVertex = /* glsl */ `
  uniform float uTime;
  uniform float uQuality;
  uniform float uPixelRatio;

  attribute float aCluster;
  attribute float aActive;
  attribute float aSeed;

  varying float vActive;
  varying float vSeed;
  varying float vDepth;

  void main() {
    vec3 pos = position;

    // Deriva ambiental lenta (por partícula, sin saltos).
    float t = uTime * 0.06;
    pos.x += sin(t + aSeed * 6.2831) * 0.4;
    pos.y += cos(t * 0.82 + aSeed * 6.2831) * 0.4;
    pos.z += sin(t * 0.6 + aSeed * 12.566) * 0.3;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    float base = mix(1.7, 3.0, aActive);
    gl_PointSize = base * uQuality * uPixelRatio * (340.0 / -mv.z);

    vActive = aActive;
    vSeed = aSeed;
    vDepth = -mv.z;
  }
`;

export const cloudFragment = /* glsl */ `
  uniform vec3 uColorDim;
  uniform vec3 uColorActive;

  varying float vActive;
  varying float vSeed;
  varying float vDepth;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float alpha = smoothstep(0.5, 0.14, d);
    if (alpha < 0.02) discard;

    vec3 col = mix(uColorDim, uColorActive, vActive);
    // Variación de brillo por partícula para romper la uniformidad.
    col *= 0.72 + 0.28 * fract(vSeed * 13.733);
    // Las activas brillan más hacia el borde (halo suave).
    if (vActive > 0.5) alpha *= 0.85 + 0.4 * d;

    gl_FragColor = vec4(col, alpha);
  }
`;
