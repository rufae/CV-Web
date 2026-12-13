import { createContext, useContext } from 'react';

import type { Dictionary } from '@/content/dictionary';
import { ES } from '@/content/es';
import type { Lang } from '@/content/types';

const STORAGE_KEY = 'cvweb.lang';
export { ES };

/**
 * Carga el diccionario de forma asíncrona. El EN no se empaqueta en el bundle
 * inicial: solo lo pide quien lo usa (ahorra ~34 kB y tiempo de evaluación
 * del JS crítico, que es lo que frena el LCP/TBT en móvil).
 */
export async function loadDictionary(lang: Lang): Promise<Dictionary> {
  if (lang === 'es') return ES;
  const module = await import('@/content/en');
  return module.EN;
}

export const TITLES: Record<Lang, string> = {
  es: 'Rafael Castaño — AI Engineer & Full Stack Developer',
  en: 'Rafael Castaño — AI Engineer & Full Stack Developer',
};

export const DESCRIPTIONS: Record<Lang, string> = {
  es: 'Portfolio de Rafael Castaño, AI Engineer & Full Stack Developer: Python, LLMs, RAG y agentes de IA, con evaluación medible y un asistente con el que puedes hablar.',
  en: 'Portfolio of Rafael Castaño, AI Engineer & Full Stack Developer: Python, LLMs, RAG and AI agents, with measurable evaluation and an assistant you can talk to.',
};

export function pickLang(stored: string | null, navigatorLang: string): Lang {
  if (stored === 'es' || stored === 'en') {
    return stored;
  }
  return navigatorLang.toLowerCase().startsWith('en') ? 'en' : 'es';
}

/**
 * Idioma que exige la RUTA (`/en` → en): es el contrato de hreflang. En el
 * servidor no hay `window`, así que vuelve a 'es' y el prerender lo pasa a
 * mano; en el cliente se deriva de la URL para hidratar igual que el HTML.
 */
export function pathLang(): Lang {
  if (typeof window === 'undefined') return 'es';
  return window.location.pathname.startsWith('/en') ? 'en' : 'es';
}

export function detectLang(): Lang {
  if (typeof window === 'undefined') {
    return 'es';
  }
  return pickLang(window.localStorage.getItem(STORAGE_KEY), window.navigator.language);
}

export interface I18nValue {
  lang: Lang;
  t: Dictionary;
  setLang: (lang: Lang) => void;
}

export const I18nContext = createContext<I18nValue>({
  lang: 'es',
  t: ES,
  setLang: () => undefined,
});

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}
