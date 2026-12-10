import { Moon, Sun } from 'lucide-react';

import { useI18n } from '@/shared/lib/i18n';
import { useTheme } from '@/app/theme-context';
import { cn } from '@/shared/ui/utils';

import { useExperience } from '../store';
import { scrollToId } from '../scroll';

const ANCHORS = [
  { id: 'scene-1', key: 'projects', scene: 1 },
  { id: 'scene-2', key: 'lab', scene: 2 },
  { id: 'scene-3', key: 'experience', scene: 3 },
  { id: 'scene-4', key: 'stack', scene: 4 },
  { id: 'scene-5', key: 'contact', scene: 5 },
] as const;

/** Navegación mínima: logo + 5 anclas + ES/EN. */
export function NavBar() {
  const { lang, t, setLang } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const staticMode = useExperience((state) => state.staticMode);
  const simpleMode = useExperience((state) => state.simpleMode);
  const setSimpleMode = useExperience((state) => state.setSimpleMode);
  const scene = useExperience((state) => state.scene);

  return (
    <header className="fixed inset-x-0 top-0 z-40 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-6">
        <a
          href="#scene-0"
          onClick={(event) => {
            event.preventDefault();
            scrollToId('scene-0');
          }}
          className="inline-flex min-h-11 items-center font-mono text-sm font-semibold tracking-tight text-foreground"
        >
          Rafael Castaño
        </a>

        <nav aria-label="Principal" className="hidden items-center gap-6 md:flex">
          {ANCHORS.map((anchor) => (
            <a
              key={anchor.id}
              href={`#${anchor.id}`}
              aria-current={scene === anchor.scene ? 'true' : undefined}
              onClick={(event) => {
                event.preventDefault();
                scrollToId(anchor.id);
              }}
              className={cn(
                'inline-flex min-h-11 items-center font-mono text-xs uppercase tracking-[0.08em] transition-colors',
                scene === anchor.scene ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t.header.nav[anchor.key]}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <button
            type="button"
            onClick={() => setSimpleMode(!simpleMode)}
            className="inline-flex h-11 items-center rounded-md border border-border px-3 font-mono text-xs uppercase tracking-[0.06em] text-muted-foreground transition-colors hover:text-foreground"
          >
            {staticMode ? t.journey.viewFull : t.journey.viewSimple}
          </button>
          {staticMode && (
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? t.header.themeToDark : t.header.themeToLight}
              className="inline-flex size-11 items-center justify-center rounded-md border border-border text-foreground transition-colors hover:bg-surface-subtle"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          )}
        </div>

        <div role="group" aria-label={t.header.language} className="flex items-center gap-1">
          {(['es', 'en'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setLang(option)}
              aria-pressed={lang === option}
              className={cn(
                'inline-flex min-h-11 min-w-11 items-center justify-center rounded font-mono text-xs uppercase transition-colors',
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
