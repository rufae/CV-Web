import { lazy, Suspense, useEffect, useState } from 'react';

import { Experience } from '@/experience/Experience';
import { useI18n } from '@/shared/lib/i18n';
import { I18nProvider } from '@/shared/lib/i18n-provider';
import { Toaster } from '@/shared/ui/sonner';

const Chat = lazy(() => import('@/features/chat/Chat'));

function AppContent() {
  const { t } = useI18n();
  const [mounted, setMounted] = useState(false);

  // La experiencia 3D es solo oscura; el claro queda en el fallback estático.
  useEffect(() => {
    document.documentElement.classList.add('dark');
    document.documentElement.style.colorScheme = 'dark';
    setMounted(true);
  }, []);

  return (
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
          <Toaster />
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AppContent />
    </I18nProvider>
  );
}
