/**
 * Póster del universo para la versión estático (sin WebGL): constelación en
 * SVG/CSS con el mismo lenguaje visual (puntos tenues + cian de acento).
 * Los nodos abrazan los BORDES: ninguno entra en la banda central de texto
 * (x 20–80, y 36–64 del viewBox) para no cruzar titulares ni leads.
 */
const NODES: Array<{ x: number; y: number; r: number; hot?: boolean }> = [
  { x: 6, y: 28, r: 2 },
  { x: 12, y: 52, r: 1.5, hot: true },
  { x: 16, y: 74, r: 2.5 },
  { x: 28, y: 72, r: 1.5 },
  { x: 38, y: 26, r: 2, hot: true },
  { x: 50, y: 20, r: 3 },
  { x: 62, y: 74, r: 1.5 },
  { x: 72, y: 28, r: 2, hot: true },
  { x: 86, y: 46, r: 2.5 },
  { x: 92, y: 68, r: 1.5 },
  { x: 94, y: 24, r: 2 },
  { x: 44, y: 82, r: 1.5 },
];

const EDGES: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 11],
  [0, 4],
  [4, 5],
  [5, 7],
  [7, 8],
  [8, 9],
  [7, 10],
  [3, 6],
  [6, 9],
];

export function StaticPoster() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute inset-0 bg-background" />
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full opacity-70"
      >
        {EDGES.map(([a, b], i) => (
          <line
            key={i}
            x1={NODES[a].x}
            y1={NODES[a].y}
            x2={NODES[b].x}
            y2={NODES[b].y}
            stroke="hsl(var(--accent) / 0.25)"
            strokeWidth={0.15}
          />
        ))}
        {NODES.map((node, i) => (
          <circle
            key={i}
            cx={node.x}
            cy={node.y}
            r={node.r}
            fill={node.hot ? 'hsl(var(--accent))' : 'hsl(var(--muted-foreground) / 0.55)'}
            opacity={node.hot ? 0.9 : 0.6}
          />
        ))}
        {/* La consulta, fija en un fotograma estático (modo simple/reduced-motion). */}
        <g aria-hidden="true">
          <circle cx={50} cy={88} r={4.6} fill="hsl(var(--accent) / 0.18)" />
          <circle cx={50} cy={88} r={1.6} fill="#ffffff" />
        </g>
      </svg>
    </div>
  );
}
