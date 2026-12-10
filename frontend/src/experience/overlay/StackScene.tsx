import { useI18n } from '@/shared/lib/i18n';

import { Reveal, SceneSection } from './SceneSection';

const CORE = 46;
const RINGS = [
  { r: 108, key: 'daily' },
  { r: 172, key: 'projects' },
  { r: 236, key: 'learning' },
];

/** Escena 4 · Stack: constelación orbital (distancia = evidencia) + la lista
 *  jerarquizada por tamaño (diario grande → aprendiendo pequeño, ≥12px). */
export function StackScene() {
  const { t } = useI18n();

  const daily = t.stack.groups.flatMap((g) => g.daily);
  const projects = t.stack.groups.flatMap((g) => g.projects);
  const learning = t.stack.now.learning;

  const place = (items: string[], ring: (typeof RINGS)[number]) =>
    items.map((name, i) => {
      const angle = (i / Math.max(1, items.length)) * Math.PI * 2 - Math.PI / 2;
      // Redondeo a 2 decimales: el SSR y el cliente minificado calculan
      // decimales distintos y React abortaba la hidratación por el atributo.
      const round = (v: number) => Math.round(v * 100) / 100;
      return {
        name,
        x: round(260 + Math.cos(angle) * ring.r),
        y: round(260 + Math.sin(angle) * ring.r),
        ring: ring.key,
      };
    });

  const dots = [
    ...place(daily, RINGS[0]),
    ...place(projects, RINGS[1]),
    ...place(learning, RINGS[2]),
  ];

  const tiers = [
    { label: t.stack.levels[0], items: daily, chip: 'border-accent/50 bg-accent/5 text-foreground text-base font-semibold' },
    { label: t.stack.levels[1], items: projects, chip: 'border-border text-foreground text-sm' },
    { label: t.stack.now.learningTitle, items: learning, chip: 'border-border text-muted-foreground text-xs' },
  ];

  return (
    <SceneSection id="scene-4">
      <div className="w-full px-6 md:px-12">
        <div className="mx-auto max-w-[1200px]">
          <Reveal className="text-scrim">
            <p className="eyebrow mb-4">04</p>
            <h2 className="text-[clamp(2rem,1.2rem+3.5vw,3.75rem)] font-bold leading-tight tracking-[-0.02em] text-foreground">
              {t.journey.scene4.title}
            </h2>
            <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-muted-foreground">
              {t.journey.scene4.lead}
            </p>
          </Reveal>

          <Reveal order={1}>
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
                <text
                  x={260}
                  y={264}
                  textAnchor="middle"
                  className="fill-foreground svg-core-label"
                >
                  {t.header.role}
                </text>
                {dots.map((dot) => (
                  <g key={dot.name}>
                    <circle
                      cx={dot.x}
                      cy={dot.y}
                      r={dot.ring === 'daily' ? 5 : dot.ring === 'projects' ? 3.5 : 2.5}
                      className="fill-accent-strong"
                      opacity={dot.ring === 'daily' ? 1 : dot.ring === 'projects' ? 0.7 : 0.45}
                    />
                    <title>{dot.name}</title>
                  </g>
                ))}
              </svg>
            </div>

            {/* Lista jerarquizada: tamaño = evidencia (siempre visible) */}
            <div className="space-y-7">
              {tiers.map((tier) => (
                <div key={tier.label}>
                  <p className="eyebrow mb-3">{tier.label}</p>
                  <ul className="flex flex-wrap gap-2">
                    {tier.items.map((item) => (
                      <li
                        key={item}
                        className={`rounded-full border px-3 py-1.5 font-medium leading-none transition-colors hover:border-accent/60 hover:text-accent-strong ${tier.chip}`}
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
          </Reveal>
        </div>
      </div>
    </SceneSection>
  );
}
