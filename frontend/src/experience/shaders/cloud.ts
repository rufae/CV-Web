/**
 * Shader de la nube de embeddings: `THREE.Points` con un material propio.
 * Cada partícula tiene cluster (constelación), densidad (núcleo vs. disperso),
 * activo (iluminada por el RAG) y semilla. Reglas anti-saturación:
 *  - tamaño de punto CLAMPADO (1–6 px CSS); nunca explota con la atenuación.
 *  - fade a medida que el punto se acerca a la cámara (los puntos junto a la
 *    cámara en la escena 0 no pueden apilar AdditiveBlending).
 *  - alfa por punto bajo (0.15–0.4); color por debajo de 1.0 salvo destacados.
 * Contraste de profundidad (Bloque 2): lo cercano gana tamaño y brillo; lo
 * lejano se apaga. `aDensity` (núcleo del clúster vs. disperso) hace legible
 * el espacio de embeddings sin añadir ruido.
 */

export const cloudVertex = /* glsl */ `
  uniform float uTime;
  uniform float uQuality;
  uniform float uPixelRatio;
  /** 0 = ruido disperso (intro), 1 = espacio de embeddings ordenado. */
  uniform float uIntro;

  attribute float aCluster;
  attribute float aActive;
  attribute float aSeed;
  attribute float aDensity;
  /** Posición de ruido de cada punto: el estado inicial de la intro. */
  attribute vec3 aNoise;

  varying float vActive;
  varying float vSeed;
  varying float vNearFade;
  varying float vDepth;
  varying float vDensity;

  void main() {
    // Intro: el ruido se ordena en clústeres (mix exacto; con uIntro=1 el
    // resultado es idéntico a la posición final).
    vec3 pos = mix(aNoise, position, uIntro);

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

    // Contraste de profundidad: 1 = cerca, 0 = lejano.
    vDepth = smoothstep(26.0, 5.0, dist);

    // Tamaño: atenuación suave + ganancia de cercanía + CLAMP 1..6 px CSS.
    // Los puntos de NÚCLEO de clúster ganan ~1 px: los cúmulos se leen como
    // cúmulos (escena 0 en reposo) sin encender más puntos ni subir la
    // luminancia media (Bloque 4).
    float base = mix(2.2, 3.6, aActive) * uQuality + 0.9 * aDensity;
    float atten = base * (10.0 / dist) * (0.7 + 0.6 * vDepth);
    float css = clamp(atten, 1.0, 6.0);
    gl_PointSize = css * uPixelRatio;

    vActive = aActive;
    vSeed = aSeed;
    vDensity = aDensity;
  }
`;

export const cloudFragment = /* glsl */ `
  uniform vec3 uColorDim;
  uniform vec3 uColorActive;

  varying float vActive;
  varying float vSeed;
  varying float vNearFade;
  varying float vDepth;
  varying float vDensity;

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
    // Profundidad: lo cercano más brillante, lo lejano se apaga.
    col *= 0.65 + 0.7 * vDepth;

    // Núcleo de clúster (densidad 1) visible; disperso MÁS apagado que en
    // la ronda 3 (0,4 → 0,26): el fondo cede contraste a los cúmulos y al
    // titular, sin sumar luz total.
    float alpha = circle * mix(0.18, 0.55, lit) * (0.5 + 0.9 * vDepth) * mix(0.26, 1.0, vDensity) * vNearFade;

    gl_FragColor = vec4(col, alpha);
  }
`;
