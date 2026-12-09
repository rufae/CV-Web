import { useMemo } from 'react';

import { useI18n } from '@/shared/lib/i18n';

const CORE = 46;
const RINGS = [
  { r: 108, key: 'daily' },
  { r: 172, key: 'projects' },
  { r: 236, key: 'learning' },
];

/** Escena 4 · Stack: constelación orbital (distancia al núcleo = evidencia)
 *  + lista siempre visible (nada solo por hover). */
export function StackScene() {
  const { t } = useI18n();

  const daily = t.stack.groups.flatMap((g) => g.daily);
  const projects = t.stack.groups.flatMap((g) => g.projects);
  const learning = t.stack.now.learning;

  const dots = useMemo(() => {
    const place = (items: string[], ring: (typeof RINGS)[number]) =>
      items.map((name, i) => {
        const angle = (i / Math.max(1, items.length)) * Math.PI * 2 - Math.PI / 2;
        return {
          name,
          x: 260 + Math.cos(angle) * ring.r,
          y: 260 + Math.sin(angle) * ring.r,
          ring: ring.key,
        };
      });
    return [
      ...place(daily, RINGS[0]),
      ...place(projects, RINGS[1]),
      ...place(learning, RINGS[2]),
    ];
  }, [daily, projects, learning]);

  const groups = [
    { label: t.stack.levels[0], items: daily, ring: RINGS[0] },
    { label: t.stack.levels[1], items: projects, ring: RINGS[1] },
    { label: t.stack.now.learningTitle, items: learning, ring: RINGS[2] },
  ];

  return (
    <section id="scene-4" className="flex min-h-[110vh] items-center">
      <div className="w-full px-6 md:px-12">
        <div className="mx-auto max-w-[1200px]">
          <div className="text-scrim">
            <p className="eyebrow mb-4">04</p>
            <h2 className="text-[clamp(2rem,1.2rem+3.5vw,3.75rem)] font-bold leading-tight tracking-[-0.02em] text-foreground">
              {t.journey.scene4.title}
            </h2>
            <p className="mt-4 max-w-[42ch] font-mono text-sm leading-relaxed text-muted-foreground">
              {t.journey.scene4.lead}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
            {/* Constelación orbital (SVG) */}
            <div className="relative mx-auto w-full max-w-[520px]">
              <svg viewBox="0 0 520 520" className="w-full" role="img" aria-label={t.journey.scene4.lead}>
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
                <text x={260} y={264} textAnchor="middle" className="fill-foreground" style={{ fontSize: 11, fontFamily: 'monospace', letterSpacing: '0.08em' }}>
                  {t.header.role}
                </text>
                {dots.map((dot) => (
                  <g key={dot.name} className="group">
                    <circle cx={dot.x} cy={dot.y} r={3.5} className="fill-accent-strong" opacity={dot.ring === 'daily' ? 1 : 0.55} />
                    <title>{dot.name}</title>
                  </g>
                ))}
              </svg>
            </div>

            {/* Lista siempre visible: distancia = evidencia */}
            <div className="space-y-6">
              {groups.map((group) => (
                <div key={group.label}>
                  <p className="mono-label mb-2 text-accent-strong">{group.label}</p>
                  <ul className="flex flex-wrap gap-x-2 gap-y-1.5">
                    {group.items.map((item) => (
                      <li key={item} className="font-mono text-[0.72rem] text-foreground">
                        {item}
                        <span aria-hidden="true" className="ml-2 text-muted-foreground">·</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
