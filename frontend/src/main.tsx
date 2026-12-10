import { hydrateRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './index.css';
import './shared/styles/global.css';
import App from './app/App.tsx';

// hydrateRoot (no createRoot): reutiliza el HTML prerenderizado en vez de
// borrarlo y re-renderizarlo. El LCP es el título del DOM desde el primer
// pintado; createRoot lo posponía a la hidratación (3 s con throttle móvil).
// Se hidrata EXACTAMENTE como el prerender (`<App/>`, sin StrictMode) para
// que el árbol coincida y no haya mismatch de hidratación.
const root = document.getElementById('root');
if (root !== null) {
  hydrateRoot(root, <App />);
}
