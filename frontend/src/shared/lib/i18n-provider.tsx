import { useEffect, useState, type ReactNode } from 'react';

import type { Dictionary } from '@/content/dictionary';
import type { Lang } from '@/content/types';

import { DESCRIPTIONS, ES, I18nContext, TITLES, detectLang, loadDictionary } from './i18n';

const STORAGE_KEY = 'cvweb.lang';

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('es');
  // Arranca siempre en ES: coincide con el prerender (hidratación limpia).
  const [dict, setDict] = useState<Dictionary>(ES);

  // Tras montar, aplica el idioma guardado (carga EN bajo demanda).
  useEffect(() => {
    const target = detectLang();
    if (target !== 'es') {
      void loadDictionary(target).then((loaded) => {
        setDict(loaded);
        setLangState(target);
      });
    }
  }, []);

  const setLang = (next: Lang) => {
    void loadDictionary(next).then((loaded) => {
      setDict(loaded);
      setLangState(next);
      window.localStorage.setItem(STORAGE_KEY, next);
    });
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = TITLES[lang];
    const description = DESCRIPTIONS[lang];
    const setMeta = (selector: string, attribute: string) => {
      const meta = document.querySelector(selector);
      if (meta !== null) {
        meta.setAttribute(attribute, selector.includes('description') ? description : TITLES[lang]);
      }
    };
    // Metadatos por idioma (OG/Twitter incluidos): el HTML prerenderizado trae
    // los de ES por defecto y el cambio de idioma los actualiza.
    setMeta('meta[name="description"]', 'content');
    setMeta('meta[property="og:title"]', 'content');
    setMeta('meta[property="og:description"]', 'content');
    setMeta('meta[name="twitter:title"]', 'content');
    setMeta('meta[name="twitter:description"]', 'content');
  }, [lang]);

  return <I18nContext.Provider value={{ lang, t: dict, setLang }}>{children}</I18nContext.Provider>;
}
