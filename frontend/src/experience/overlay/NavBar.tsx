import { useI18n } from '@/shared/lib/i18n';
import { cn } from '@/shared/ui/utils';

import { scrollToId } from '../scroll';

const ANCHORS = [
  { id: 'scene-1', key: 'projects' },
  { id: 'scene-2', key: 'lab' },
  { id: 'scene-3', key: 'experience' },
  { id: 'scene-4', key: 'stack' },
  { id: 'scene-5', key: 'contact' },
] as const;

/** Navegación mínima: logo + 5 anclas + ES/EN. Sin selector de tema. */
export function NavBar() {
  const { lang, t, setLang } = useI18n();

  return (
    <header className="fixed inset-x-0 top-0 z-40 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-6">
        <a
          href="#scene-0"
          onClick={(event) => {
            event.preventDefault();
            scrollToId('scene-0');
          }}
          className="font-mono text-sm font-semibold tracking-tight text-foreground"
        >
          Rafael Castaño
        </a>

        <nav aria-label="Principal" className="hidden items-center gap-6 md:flex">
          {ANCHORS.map((anchor) => (
            <a
              key={anchor.id}
              href={`#${anchor.id}`}
              onClick={(event) => {
                event.preventDefault();
                scrollToId(anchor.id);
              }}
              className="font-mono text-[0.72rem] uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-foreground"
            >
              {t.header.nav[anchor.key]}
            </a>
          ))}
        </nav>

        <div role="group" aria-label={t.header.language} className="flex items-center gap-1">
          {(['es', 'en'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setLang(option)}
              aria-pressed={lang === option}
              className={cn(
                'rounded px-2 py-1 font-mono text-xs uppercase transition-colors',
                lang === option
                  ? 'bg-accent-strong text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
