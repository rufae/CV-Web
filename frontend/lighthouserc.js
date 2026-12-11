// Configuración de Lighthouse CI.
//
// NOTA sobre los umbrales de performance: el runner de GitHub (2 vCPU, sin GPU)
// renderiza WebGL con SwiftShader y triplica el TBT respecto a una máquina con
// GPU. Los PRESUPUESTOS reales (Lighthouse ≥ 90 desktop y ≥ 85 móvil, TBT,
// LCP, CLS) se miden y se documentan en docs/design.md §6 con Chrome + GPU;
// aquí se fija el suelo que el runner sí puede vigilar sin falsos negativos.
module.exports = {
  ci: {
    collect: {
      staticDistDir: './dist',
      numberOfRuns: 3,
      settings: {
        formFactor: 'mobile',
        screenEmulation: {
          mobile: true,
          width: 412,
          height: 823,
          deviceScaleFactor: 2.625,
          disabled: false,
        },
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.75 }],
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:best-practices': ['error', { minScore: 0.95 }],
        'categories:seo': ['error', { minScore: 0.95 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 4000 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.05 }],
        'total-blocking-time': ['error', { maxNumericValue: 1600 }],
      },
    },
  },
};
