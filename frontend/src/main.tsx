import { hydrateRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './index.css';
import './shared/styles/global.css';
import App from './app/App.tsx';
import { pathLang } from './shared/lib/i18n';

// hydrateRoot (no createRoot): reutiliza el HTML prerenderizado en vez de
// borrarlo y re-renderizarlo. El LCP es el título del DOM desde el primer
// pintado; createRoot lo posponía a la hidratación (3 s con throttle móvil).
// Se hidrata EXACTAMENTE como el prerender (`<App/>`, sin StrictMode) para
// que el árbol coincida y no haya mismatch de hidratación.
const root = document.getElementById('root');
if (root !== null) {
  // `/en` sirve HTML prerenderizado en inglés: antes de hidratar se carga el
  // diccionario EN (chunk aparte, solo en esa ruta) para que el primer render
  // del cliente coincida con el HTML (sin mismatch, sin parpadeo).
  if (pathLang() === 'en') {
    void import('./content/en').then(({ EN }) => {
      hydrateRoot(root, <App initialLang="en" initialDict={EN} />);
    });
  } else {
    hydrateRoot(root, <App />);
  }
}
