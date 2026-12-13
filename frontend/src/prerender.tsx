import { Writable } from 'node:stream';

import { renderToPipeableStream } from 'react-dom/server';

import App from './app/App';
import { EN } from './content/en';
import { ES } from './content/es';
import { DESCRIPTIONS, TITLES } from './shared/lib/i18n';
import type { Lang } from './content/types';

/** Metadatos por idioma: los usa `prerender.mjs` para escribir /en. */
export const META: Record<Lang, { title: string; description: string }> = {
  es: { title: TITLES.es, description: DESCRIPTIONS.es },
  en: { title: TITLES.en, description: DESCRIPTIONS.en },
};

/**
 * Entrada de prerender: genera el HTML inicial de la home para SEO.
 *
 * Usa `renderToPipeableStream` (renderer MODERNO de React 19) y no
 * `renderToStaticMarkup` (legacy): el legacy emite atributos camelCase
 * (`autoComplete`), elementos void auto-cerrados (`<input/>`) y estilos con
 * otra serialización que el cliente, y la hidratación abortaba con #418 —
 * el DOM se regeneraba en el cliente y se perdía el beneficio del LCP.
 */
export function render(lang: Lang = 'es'): Promise<string> {
  const initialLang = lang;
  const initialDict = lang === 'en' ? EN : ES;
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const sink = new Writable({
      write(chunk: Buffer, _encoding, callback) {
        chunks.push(chunk);
        callback();
      },
      final(callback) {
        callback();
        resolve(Buffer.concat(chunks).toString('utf8'));
      },
    });
    const { pipe } = renderToPipeableStream(
      <App initialLang={initialLang} initialDict={initialDict} />,
      {
        onAllReady() {
          pipe(sink);
        },
        onError(error) {
          reject(error);
        },
      },
    );
  });
}
