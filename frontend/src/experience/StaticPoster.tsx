/**
 * Póster del universo para la versión estático (sin WebGL): constelación en
 * SVG/CSS con el mismo lenguaje visual (puntos tenues + cian de acento).
 */
const NODES: Array<{ x: number; y: number; r: number; hot?: boolean }> = [
  { x: 8, y: 30, r: 2 },
  { x: 16, y: 62, r: 1.5 },
  { x: 24, y: 44, r: 2.5, hot: true },
  { x: 33, y: 70, r: 1.5 },
  { x: 41, y: 26, r: 2 },
  { x: 49, y: 55, r: 3, hot: true },
  { x: 57, y: 34, r: 1.5 },
  { x: 65, y: 66, r: 2 },
  { x: 72, y: 40, r: 2.5, hot: true },
  { x: 81, y: 58, r: 1.5 },
  { x: 89, y: 30, r: 2 },
  { x: 94, y: 72, r: 1.5 },
];

const EDGES: Array<[number, number]> = [
  [0, 2],
  [2, 4],
  [4, 5],
  [5, 7],
  [7, 8],
  [8, 10],
  [1, 3],
  [3, 5],
  [5, 6],
  [6, 8],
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
      </svg>
    </div>
  );
}
