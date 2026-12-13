import { lazy, Suspense, useEffect, useState } from 'react';

import { Experience } from '@/experience/Experience';
import { useExperience } from '@/experience/store';
import type { Dictionary } from '@/content/dictionary';
import type { Lang } from '@/content/types';
import { useI18n } from '@/shared/lib/i18n';
import { I18nProvider } from '@/shared/lib/i18n-provider';

import { ThemeContext } from './theme-context';

const Chat = lazy(() => import('@/features/chat/Chat'));
const Toaster = lazy(() =>
  import('@/shared/ui/sonner').then((module) => ({ default: module.Toaster })),
);

function AppContent() {
  const { t } = useI18n();
  const [mounted, setMounted] = useState(false);
  const staticMode = useExperience((state) => state.staticMode);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof document === 'undefined') return 'light';
    const saved = localStorage.getItem('theme');
    if (saved !== null) return saved === 'dark' ? 'dark' : 'light';
    return 'light';
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  // La experiencia 3D es siempre oscura; la versión estática respeta el tema.
  useEffect(() => {
    const effective = staticMode ? theme : 'dark';
    document.documentElement.classList.toggle('dark', effective === 'dark');
    document.documentElement.style.colorScheme = effective;
  }, [theme, staticMode]);

  const toggleTheme = () => {
    setTheme((previous) => {
      const next = previous === 'dark' ? 'light' : 'dark';
      localStorage.setItem('theme', next);
      return next;
    });
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <div className="min-h-screen bg-background text-foreground">
        <a
          href="#scene-0"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-accent-strong focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
        >
          {t.common.skipToContent}
        </a>

        <Experience />

        {mounted && (
          <>
            <Suspense fallback={null}>
              <Chat />
            </Suspense>
            <Suspense fallback={null}>
              <Toaster />
            </Suspense>
          </>
        )}
      </div>
    </ThemeContext.Provider>
  );
}

export default function App({
  initialLang,
  initialDict,
}: {
  initialLang?: Lang;
  initialDict?: Dictionary;
} = {}) {
  return (
    <I18nProvider initialLang={initialLang} initialDict={initialDict}>
      <AppContent />
    </I18nProvider>
  );
}
