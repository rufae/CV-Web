import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const template = await readFile('dist/index.html', 'utf8');
const { render, META } = await import('../dist-ssr/prerender.js');

// `render()` usa el renderer moderno (renderToPipeableStream), cuya salida
// coincide con la hidratación del cliente → sin mismatch (#418).
const marker = '<div id="root"></div>';
if (!template.includes(marker)) {
  throw new Error('No se encontró el contenedor #root en dist/index.html');
}

const PLACEHOLDER = 'https://cv.tudominio.example';

/**
 * Reescribe los metadatos de la home para la página EN (`/en`): el
 * prerender del ES es la plantilla. canonical/og:url/JSON-LD apuntan a
 * `/en` (hreflang lo empareja), `html[lang]` y el texto de cabecera cambian
 * de idioma. La sustitución de dominio ocurre después, en
 * `apply-site-url.mjs`, sobre AMBOS archivos.
 */
function toEnglish(page) {
  const meta = META.en;
  return page
    .replace('<html lang="es"', '<html lang="en"')
    .replace(/<title>[^<]*<\/title>/, `<title>${meta.title}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${meta.description}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${meta.title}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${meta.description}$2`)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${meta.title}$2`)
    .replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${meta.description}$2`)
    .replace(
      `<link rel="canonical" href="${PLACEHOLDER}/" />`,
      `<link rel="canonical" href="${PLACEHOLDER}/en" />`,
    )
    .replace(
      `<meta property="og:url" content="${PLACEHOLDER}/" />`,
      `<meta property="og:url" content="${PLACEHOLDER}/en" />`,
    )
    .replace(`"url": "${PLACEHOLDER}/"`, `"url": "${PLACEHOLDER}/en"`)
    .replace('<meta property="og:locale" content="es_ES" />', '<meta property="og:locale" content="en_US" />')
    .replace(
      '<meta property="og:locale:alternate" content="en_US" />',
      '<meta property="og:locale:alternate" content="es_ES" />',
    );
}

async function buildPage(lang, outFile) {
  const html = await render(lang);
  let page = template.replace(marker, `<div id="root">${html}</div>`);
  if (lang === 'en') page = toEnglish(page);
  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, page);
  console.log(`Prerender ${lang}: ${outFile}`);
}

await buildPage('es', 'dist/index.html');
await buildPage('en', 'dist/en/index.html');
