import { useEffect, useState, type ReactNode } from 'react';

import type { Dictionary } from '@/content/dictionary';
import type { Lang } from '@/content/types';

import {
  DESCRIPTIONS,
  ES,
  I18nContext,
  TITLES,
  detectLang,
  loadDictionary,
  pathLang,
} from './i18n';

const STORAGE_KEY = 'cvweb.lang';

export function I18nProvider({
  children,
  initialLang,
  initialDict,
}: {
  children: ReactNode;
  /** Idioma del prerender (`/en` lo pasa el build); en cliente se deriva de la URL. */
  initialLang?: Lang;
  /** Diccionario del prerender: en `/en` el cliente lo trae antes de hidratar. */
  initialDict?: Dictionary;
}) {
  // Arranca con el idioma de la RUTA (coincide con el prerender → hidratación
  // limpia); en `/` es ES, igual que siempre.
  const [lang, setLangState] = useState<Lang>(() => initialLang ?? pathLang());
  const [dict, setDict] = useState<Dictionary>(initialDict ?? ES);

  // Tras montar, en `/` se aplica el idioma guardado (carga EN bajo demanda).
  // En `/en` la URL manda: no se toca.
  useEffect(() => {
    if (pathLang() === 'en') return;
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
      // hreflang dice que EN vive en `/en`: la URL y los metadatos siguen al
      // idioma para que canonical/og:url no mientan tras cambiar.
      const path = next === 'en' ? '/en' : '/';
      if (window.location.pathname !== path) {
        window.history.replaceState(
          null,
          '',
          path + window.location.search + window.location.hash,
        );
      }
      const setAttribute = (selector: string, attribute: string, value: string) => {
        const el = document.querySelector(selector);
        if (el !== null) el.setAttribute(attribute, value);
      };
      const origin = window.location.origin;
      setAttribute('link[rel="canonical"]', 'href', `${origin}${path}`);
      setAttribute('meta[property="og:url"]', 'content', `${origin}${path}`);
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
