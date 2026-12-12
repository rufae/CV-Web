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
      {/* Cabecera compacta en móvil (h-14) para no tapar titulares. */}
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-4 md:h-16 md:px-6">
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
                // Sin uppercase (solo los eyebrows lo llevan) y tracking suave:
                // el nav en mono versalitas con 0,08em cansaba la lectura.
                'inline-flex min-h-11 items-center font-mono text-xs tracking-[0.02em] transition-colors',
                scene === anchor.scene ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t.header.nav[anchor.key]}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          {/* Versión simple: enlace secundario, no un botón con borde. */}
          <button
            type="button"
            onClick={() => setSimpleMode(!simpleMode)}
            className="inline-flex min-h-11 items-center font-mono text-xs tracking-[0.02em] text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline"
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

        {/* ES/EN: control segmentado discreto (sin bloque cian de 44 px). */}
        <div
          role="group"
          aria-label={t.header.language}
          className="flex items-center rounded-full border border-border bg-surface/60 p-0.5"
        >
          {(['es', 'en'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setLang(option)}
              aria-pressed={lang === option}
              className={cn(
                'inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 font-mono text-xs tracking-[0.02em] transition-colors',
                lang === option
                  ? 'bg-surface-subtle font-medium text-foreground'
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
