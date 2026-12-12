// @vitest-environment jsdom
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { FACTS } from '@/content/facts';
import { I18nProvider } from '@/shared/lib/i18n-provider';

import { TrajectoryScene } from '../TrajectoryScene';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
});

describe('trayectoria: las fechas salen de facts.json', () => {
  it('cada hito muestra el periodo de la fuente única (vault → facts.json)', async () => {
    await act(async () => {
      root.render(
        <I18nProvider>
          <TrajectoryScene />
        </I18nProvider> as ReactElement,
      );
    });

    const years = Array.from(container.querySelectorAll('.mono-label')).map((el) => el.textContent);

    // Los valores CANÓNICOS (los que corrigen el contenido antiguo: antes
    // decía '2023–2025' y 'Intensivo · 3 meses · remoto' sin fecha).
    expect(years).toEqual([
      'sept 2022 - jun 2025',
      'marzo 2025 - junio 2025',
      'junio 2025 - actualidad',
      'hasta feb 2026',
    ]);

    // Y coinciden exactamente con facts.json (no hay otra fuente).
    expect(years).toEqual([
      FACTS.education?.find((entry) => entry.id === 'cfgs-dam')?.period,
      FACTS.experience?.find((entry) => entry.type === 'Prácticas')?.period,
      FACTS.experience?.find((entry) => entry.role.includes('Full Stack'))?.period,
      FACTS.education?.find((entry) => entry.id === 'master-iia')?.period,
    ]);
  });

  it('el contenido ya no duplica la fecha del CFGS (vive en facts)', async () => {
    const es = await import('@/content/es');
    expect(es.ES.education.cfgsCenter).not.toMatch(/20\d\d/);
  });
});
