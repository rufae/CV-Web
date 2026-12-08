/**
 * Shader de la nube de embeddings: `THREE.Points` con un material propio.
 * Cada partícula tiene cluster (constelación), activo (iluminada por el RAG)
 * y semilla. Reglas anti-saturación:
 *  - tamaño de punto CLAMPADO (1–6 px CSS); nunca explota con la atenuación.
 *  - fade a medida que el punto se acerca a la cámara (los puntos junto a la
 *    cámara en la escena 0 no pueden apilar AdditiveBlending).
 *  - alfa por punto bajo (0.15–0.4); color por debajo de 1.0 salvo destacados.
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
  varying float vNearFade;

  void main() {
    vec3 pos = position;

    // Deriva ambiental lenta (por partícula, sin saltos).
    float t = uTime * 0.06;
    pos.x += sin(t + aSeed * 6.2831) * 0.35;
    pos.y += cos(t * 0.82 + aSeed * 6.2831) * 0.35;
    pos.z += sin(t * 0.6 + aSeed * 12.566) * 0.25;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    float dist = max(-mv.z, 0.001);

    // Los puntos pegados a la cámara se desvanecen (evita mancha blanca).
    vNearFade = smoothstep(1.2, 4.5, dist);

    // Tamaño: atenuación suave + CLAMP 1..6 px CSS (x DPR para framebuffer).
    float base = mix(1.8, 3.2, aActive) * uQuality;
    float atten = base * (10.0 / dist);
    float css = clamp(atten, 1.0, 6.0);
    gl_PointSize = css * uPixelRatio;

    vActive = aActive;
    vSeed = aSeed;
  }
`;

export const cloudFragment = /* glsl */ `
  uniform vec3 uColorDim;
  uniform vec3 uColorActive;

  varying float vActive;
  varying float vSeed;
  varying float vNearFade;

  void main() {
    if (vNearFade < 0.02) discard;

    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    // Núcleo con halo muy suave.
    float circle = smoothstep(0.5, 0.08, d);
    if (circle <= 0.0) discard;

    // Alfa bajo por punto: la acumulación suma despacio, no se quema.
    // ~5% de puntos se marcan en cian claro (destacados) para dar vida;
    // el resto es azul-gris tenue. vActive lo pondrá el RAG (M4).
    float hl = step(0.95, fract(vSeed * 7.31));
    float lit = max(vActive, hl);

    vec3 col = mix(uColorDim, uColorActive, lit);
    col *= 0.82 + 0.18 * fract(vSeed * 13.733);

    float alpha = circle * mix(0.16, 0.5, lit) * vNearFade;

    gl_FragColor = vec4(col, alpha);
  }
`;
