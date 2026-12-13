import axe from 'axe-core';
import { expect, test, type Page } from '@playwright/test';

/**
 * Verificación obligatoria de la experiencia (Bloque 8).
 *
 * Estos tests FALLAN si:
 *  · hay texto visible por debajo de 12 px,
 *  · el contraste del H1 baja de 7:1 sobre el fondo real (con la nube detrás),
 *  · la luminancia media del canvas sube de 0,12 en modo oscuro,
 *  · una etiqueta/nodo del pipeline se cruza con las cifras de la escena 2,
 *  · la escena activa no es la sección centrada,
 *  · se pide un dominio externo (cero terceros).
 */

const SIZES = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
];

function scrollToScene(page: Page, index: number) {
  return page.evaluate((idx) => {
    const el = document.getElementById(`scene-${idx}`);
    if (el === null) return;
    const r = el.getBoundingClientRect();
    window.scrollTo(0, r.top + window.scrollY + r.height / 2 - window.innerHeight / 2);
  }, index);
}

/**
 * Espera a que la sonda de la consulta deje de moverse: la cámara viaja
 * con `damp3` y tras un salto de escena tarda ~2 s en asentar (y más con
 * la carga de la máquina). Sin esto la comparación mide el vuelo de la
 * cámara, no un "salto" del panel.
 */
async function settleProbe(page: Page): Promise<void> {
  let previous = '';
  for (let attempt = 0; attempt < 40; attempt++) {
    await page.waitForTimeout(150);
    const current = JSON.stringify(
      await page.evaluate(() => {
        const probe = (window as unknown as { __queryProbe?: { x: number; y: number } })
          .__queryProbe;
        return probe === undefined ? null : { x: probe.x, y: probe.y };
      }),
    );
    if (attempt >= 2 && current === previous) return;
    previous = current;
  }
}

/** Muestrea una captura en el navegador y devuelve métricas de píxeles. */
async function sampleScreenshot(
  page: Page,
  clip: { x: number; y: number; width: number; height: number },
  fn: string,
): Promise<number> {
  const shot = await page.screenshot({ clip });
  return page.evaluate(
    ({ b64, fnSource }) =>
      new Promise<number>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext('2d')!;
          ctx.drawImage(img, 0, 0);
          const data = ctx.getImageData(0, 0, c.width, c.height).data;
          const fn = new Function('data', 'width', 'height', `return (${fnSource})(data, width, height)`);
          resolve(fn(data, c.width, c.height));
        };
        img.src = 'data:image/png;base64,' + b64;
      }),
    { b64: shot.toString('base64'), fnSource: fn },
  );
}

test.describe('experiencia: verificación de presupuestos visuales', () => {
  test('cero peticiones a dominios externos', async ({ page }) => {
    const external: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (!['localhost', '127.0.0.1', ''].includes(url.hostname) && url.protocol !== 'data:') {
        external.push(request.url());
      }
    });
    await page.goto('/');
    await page.waitForTimeout(5500);
    expect(external).toEqual([]);
  });

  test('ningún texto visible por debajo de 12 px', async ({ page }) => {
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await page.goto('/');
      await page.waitForTimeout(3500);
      const small = await page.evaluate(() => {
        const bad: string[] = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode();
        while (node !== null) {
          const parent = node.parentElement;
          const text = (node.textContent ?? '').trim();
          if (parent !== null && text !== '' && parent.offsetParent !== null && !parent.closest('.sr-only')) {
            const px = Number.parseFloat(getComputedStyle(parent).fontSize);
            if (px < 12) bad.push(`${text.slice(0, 24)} → ${px}px`);
          }
          node = walker.nextNode();
        }
        return bad;
      });
      expect(small, `textos <12px en ${size.width}x${size.height}`).toEqual([]);
    }
  });

  test('la escena activa es siempre la sección centrada', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(4500);
    for (let i = 0; i < 6; i++) {
      await scrollToScene(page, i);
      await page.waitForTimeout(700);
      const reported = await page.evaluate(() => Number(document.documentElement.dataset.scene ?? -1));
      expect(reported, `escena activa al centrar scene-${i}`).toBe(i);
    }
  });

  test('las etiquetas del pipeline no se cruzan con las cifras', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(5500);
    await scrollToScene(page, 2);
    await page.waitForTimeout(2500);
    const overlaps = await page.evaluate(() => {
      const boxes = (selector: string) =>
        Array.from(document.querySelectorAll<HTMLElement>(selector)).map((el) => el.getBoundingClientRect());
      const intersects = (a: DOMRect, b: DOMRect) =>
        a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      const numbers = boxes('#scene-2 .t-figure');
      const labels = boxes('.world-label');
      const sources = boxes('#scene-2 .text-scrim p');
      const bad: string[] = [];
      for (const label of labels) {
        for (const number of [...numbers, ...sources]) {
          if (intersects(label, number)) bad.push(`etiqueta ${Math.round(label.x)},${Math.round(label.y)}`);
        }
      }
      return bad;
    });
    expect(overlaps).toEqual([]);
  });

  test('contraste del H1 ≥ 7:1 sobre el fondo real', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(5500);
    // La intro (≤2,5 s) ya terminó: se mide el estado en reposo.
    await page.waitForFunction(() => document.documentElement.dataset.intro !== 'running');
    const shot = await page.screenshot();
    const ratio = await page.evaluate(
      (b64) =>
        new Promise<number>((resolve) => {
          const el = document.querySelector('h1')!;
          const rect = el.getBoundingClientRect();
          const img = new Image();
          img.onload = () => {
            const c = document.createElement('canvas');
            c.width = img.width;
            c.height = img.height;
            const ctx = c.getContext('2d')!;
            ctx.drawImage(img, 0, 0);
            const data = ctx.getImageData(rect.left, rect.top, rect.width, rect.height).data;
            const lum: number[] = [];
            for (let i = 0; i < data.length; i += 4) {
              lum.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
            }
            lum.sort((a, b) => a - b);
            const bg = lum[Math.floor(lum.length * 0.15)]; // fondo real (glifos aparte)
            const rgb = /rgb\((\d+), ?(\d+), ?(\d+)\)/.exec(getComputedStyle(el).color)!;
            const lin = (v: number) => {
              const s = v / 255;
              return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
            };
            const fgLum = 0.2126 * lin(+rgb[1]) + 0.7152 * lin(+rgb[2]) + 0.0722 * lin(+rgb[3]);
            const bgLum = lin(bg);
            resolve((Math.max(fgLum, bgLum) + 0.05) / (Math.min(fgLum, bgLum) + 0.05));
          };
          img.src = 'data:image/png;base64,' + b64;
        }),
      shot.toString('base64'),
    );
    expect(ratio).toBeGreaterThanOrEqual(7);
  });

  test('la constelación: marcador DOM y vértice del hilo a < 4 px', async ({ page }) => {
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await page.goto('/');
      await page.waitForTimeout(4000);
      await page.evaluate(() => {
        const el = document.getElementById('scene-1');
        const r = el.getBoundingClientRect();
        window.scrollTo({ top: r.top + window.scrollY + r.height / 2 - window.innerHeight / 2, behavior: 'instant' });
      });
      await page.waitForTimeout(1200); // el reveal termina su entrada
      const distances = await page.evaluate(() => {
        const band = document.querySelector('.const-band');
        if (band === null) return [-1];
        const vertices = JSON.parse(band.getAttribute('data-vertices') ?? '[]') as number[][];
        const bandRect = band.getBoundingClientRect();
        const rings = Array.from(document.querySelectorAll('.const-node .node-ring'));
        return rings.map((ring, i) => {
          const r = ring.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const vx = bandRect.left + (vertices[i]?.[0] ?? 0) / 100 * bandRect.width;
          const vy = bandRect.top + (vertices[i]?.[1] ?? 0) / 100 * bandRect.height;
          return Math.round(Math.hypot(cx - vx, cy - vy) * 10) / 10;
        });
      });
      expect(distances.length, `nodos en ${size.width}x${size.height}`).toBe(5);
      expect(
        distances.filter((d) => d >= 4),
        `desalineación en ${size.width}x${size.height} (px)`,
      ).toEqual([]);
    }
  });

  test('trayectoria: nodos 3D a < 6 px de su entrada DOM y dentro del viewport', async ({
    page,
  }) => {
    // 4 tamaños × (carga 4,5 s + asentamiento 1,8 s) superan el timeout por
    // defecto cuando la suite corre en paralelo.
    test.setTimeout(120_000);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await page.goto('/');
      await page.waitForTimeout(4500);
      await scrollToScene(page, 3);
      await page.waitForTimeout(1800);
      const data = await page.evaluate(() => {
        const entries = Array.from(document.querySelectorAll('[data-traj-index]')).map((el) => {
          const r = el.getBoundingClientRect();
          return { cy: r.top + r.height / 2, text: (el.textContent ?? '').trim().slice(0, 18) };
        });
        const probe = window.__trajectoryProbe ?? [];
        return { entries, probe };
      });
      expect(data.entries.length, `entradas DOM en ${size.width}x${size.height}`).toBe(3);
      data.entries.forEach((entry, i) => {
        const node = data.probe[i];
        expect(node, `nodo ${i} sin sonda en ${size.width}x${size.height}`).toBeDefined();
        // Desviación vertical DOM ↔ 3D.
        expect(
          Math.abs(node!.y - entry.cy),
          `nodo ${i} ("${entry.text}") en ${size.width}x${size.height}: 3D y=${node!.y} DOM y=${Math.round(entry.cy)}`,
        ).toBeLessThan(6);
        // Hilo completo dentro del viewport con margen ≥ 24 px.
        expect(node!.x).toBeGreaterThanOrEqual(24);
        expect(node!.x).toBeLessThanOrEqual(size.width - 24);
        expect(node!.y).toBeGreaterThanOrEqual(24);
        expect(node!.y).toBeLessThanOrEqual(size.height - 24);
      });
    }
  });

  test('móvil: ningún titular queda bajo la cabecera en las 6 escenas', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.waitForTimeout(4500);
    const headerBottom = await page.evaluate(() =>
      Math.round(document.querySelector('header')?.getBoundingClientRect().bottom ?? 0),
    );
    for (let i = 0; i < 6; i++) {
      // Posición en la que la escena ACABA de activarse (data-scene = i).
      const target = await page.evaluate((idx) => {
        const ids = ['scene-0', 'scene-1', 'scene-2', 'scene-3', 'scene-4', 'scene-5'];
        const centers = ids.map((id) => {
          const el = document.getElementById(id);
          const r = el.getBoundingClientRect();
          return r.top + window.scrollY + r.height / 2;
        });
        const y = idx === 0 ? 0 : (centers[idx - 1] + centers[idx]) / 2;
        return Math.max(0, y - window.innerHeight / 2);
      }, i);
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), target);
      await page.waitForTimeout(600);
      // El eyebrow es el primer texto de la escena: también debe quedar libre.
      const textTop = await page.evaluate((idx) => {
        const section = document.getElementById(`scene-${idx}`);
        if (section === null) return -1;
        const tops = Array.from(section.querySelectorAll('.eyebrow, h1, h2'))
          .filter((el) => el.getClientRects().length > 0)
          .map((el) => Math.round(el.getBoundingClientRect().top));
        return tops.length > 0 ? Math.min(...tops) : -1;
      }, i);
      expect(textTop, `scene-${i}: primer texto en y=${textTop} (cabecera ${headerBottom})`).toBeGreaterThan(headerBottom);
    }
  });

  test('la escena de stack no pone chips: todo vive en el panel', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(4000);
    await page.evaluate(() => {
      const el = document.getElementById('scene-4');
      const r = el.getBoundingClientRect();
      window.scrollTo({ top: r.top + window.scrollY + r.height / 2 - window.innerHeight / 2, behavior: 'instant' });
    });
    await page.waitForTimeout(900);
    const chips = await page.evaluate(
      () => document.querySelectorAll('#scene-4 li.rounded-full').length,
    );
    expect(chips, 'chips visibles en la escena (el detalle va al panel)').toBe(0);
    // Los anillos se explican SOBRE la órbita y el núcleo no desborda.
    const orbit = await page.evaluate(() => {
      const rings = Array.from(document.querySelectorAll('.orbit-ring-label')).map(
        (el) => el.textContent,
      );
      const core = document.querySelector('.orbit-core-label');
      const r = core?.getBoundingClientRect();
      return { rings, core: core?.textContent ?? '', w: Math.round(r?.width ?? 0) };
    });
    expect(orbit.rings).toEqual(['a diario', 'en proyectos', 'aprendiendo']);
    expect(orbit.core).toBe('yo');
    expect(orbit.w, 'la etiqueta del núcleo cabe en el círculo').toBeLessThanOrEqual(52);
    // Copy de usuario, sin meta-comentario del diseño.
    await expect(page.getByText(/Cerca: lo uso a diario/)).toBeVisible();
    await expect(page.getByText(/Sin porcentajes/)).toHaveCount(0);
    // Y el panel sí los tiene
    await page.getByRole('button', { name: /stack completo|all technologies/i }).click();
    await page.waitForTimeout(700);
    const panelChips = await page.evaluate(
      () => document.querySelectorAll('aside[role=dialog] li.rounded-full').length,
    );
    expect(panelChips).toBeGreaterThan(30);
  });

  test('el formulario muestra el aviso de privacidad y abre su panel', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(4000);
    await page.evaluate(() => {
      const el = document.getElementById('scene-5');
      const r = el.getBoundingClientRect();
      window.scrollTo({ top: r.top + window.scrollY + r.height / 2 - window.innerHeight / 2, behavior: 'instant' });
    });
    await page.waitForTimeout(900);
    await expect(page.getByText(/uso tus datos solo para responderte|only use your data/i)).toBeVisible();
    await page.getByRole('button', { name: /más información|learn more/i }).click();
    await page.waitForTimeout(700);
    const panel = page.locator('aside[role=dialog]');
    await expect(panel).toBeVisible();
    await expect(panel.getByText(/derechos|rights/i).first()).toBeVisible();
    await expect(panel.getByText(/cookies/i).first()).toBeVisible();
  });

  test('contacto: errores inline, límite de tasa, éxito con pulso y bordes ≥3:1', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(4500);
    await scrollToScene(page, 5);
    await page.waitForTimeout(900);

    // Bordes de campo contra su fondo (compuestos) ≥ 3:1.
    const borderRatio = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('#c-name')!;
      const cs = getComputedStyle(el);
      const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
      const bg = parse(cs.backgroundColor);
      const [br, bgc, bb, ba = 1] = parse(cs.borderTopColor);
      const mix = (i: number, fg: number) => fg * ba + bg[i] * (1 - ba);
      const border = [mix(0, br), mix(1, bgc), mix(2, bb)];
      const lin = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      const lum = (c: number[]) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
      const a = lum(border);
      const b = lum(bg.slice(0, 3));
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    expect(borderRatio).toBeGreaterThanOrEqual(3);

    const submit = page.getByRole('button', { name: /enviar|send/i });
    // 1) Vacío → 3 errores inline accesibles (aria-invalid + role=alert).
    await submit.click();
    await page.waitForTimeout(300);
    expect(await page.locator('#scene-5 [aria-invalid=true]').count()).toBe(3);
    await expect(page.locator('#scene-5 [role=alert]').first()).toBeVisible();

    // 2) Límite de tasa (mock 429): el estado muestra los segundos.
    await page.route('**/api/contact', (route) =>
      route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'rate_limited', retry_after_s: 42 }),
      }),
    );
    await page.fill('#c-name', 'Ana');
    await page.fill('#c-email', 'ana@example.com');
    await page.fill('#c-msg', 'Hola');
    await submit.click();
    await expect(page.locator('#scene-5 [role=status]')).toContainText('42');

    // 3) Éxito → toast + pulso de "Respuesta" de la consulta.
    await page.unroute('**/api/contact');
    await page.route('**/api/contact', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'sent' }),
      }),
    );
    await page.fill('#c-name', 'Ana');
    await page.fill('#c-email', 'ana@example.com');
    await page.fill('#c-msg', 'Hola');
    await submit.click();
    await page.waitForTimeout(400);
    const boost = await page.evaluate(() => window.__queryProbe?.boost ?? 0);
    expect(boost, 'la consulta pulsa al enviar').toBeGreaterThan(0);
    await expect(page.locator('[data-sonner-toast]').first()).toBeVisible();
  });

  test('abrir y cerrar paneles conserva el scroll y no salta la cámara', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(4500);
    await scrollToScene(page, 3);
    // El puntero también mueve la cámara (paralaje): se fija en el mismo sitio
    // antes de las dos medidas para no atribuirle un "salto" al panel.
    await page.mouse.move(720, 450);
    // La cámara tarda en asentarse tras el salto de escena (la trayectoria
    // tiene un lead más largo y la escena es más alta): se mide cuando la
    // sonda deja de moverse, no a mitad del amortiguamiento.
    await settleProbe(page);
    const before = await page.evaluate(() => ({
      y: window.scrollY,
      x: window.__queryProbe?.x ?? -1,
      probe: window.__queryProbe?.y ?? -1,
    }));

    // Panel de la trayectoria (primera entrada).
    await page.locator('[data-traj-index="0"]').click();
    await page.waitForTimeout(600);
    await page.keyboard.press('Escape');
    await page.mouse.move(720, 450);
    await settleProbe(page);

    const after = await page.evaluate(() => ({
      y: window.scrollY,
      x: window.__queryProbe?.x ?? -1,
      probe: window.__queryProbe?.y ?? -1,
    }));
    expect(after.y, 'el scroll no se mueve al abrir/cerrar el panel').toBe(before.y);
    // La cámara no da un salto: la sonda (proyectada con la cámara) vuelve
    // al mismo píxel en X e Y.
    expect(Math.abs(after.probe - before.probe), 'la cámara no salta (Y)').toBeLessThan(8);
    expect(Math.abs(after.x - before.x), 'la cámara no salta (X)').toBeLessThan(8);
  });

  test('el email se ensambla en cliente: no viaja en el HTML servido', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(4000);
    const email = (await page.locator('[data-contact-email]').textContent())?.trim() ?? '';
    expect(email).toContain('@');
    const html = await (await page.request.get('/')).text();
    expect(html).not.toContain(email);
  });

  test('el HTML prerenderizado lleva el CV actual y nada obsoleto', async ({ page }) => {
    const html = await (await page.request.get('/')).text();
    // Presente (contenido nuevo servido sin JavaScript)
    expect(html).toContain('AePTIC');
    expect(html).toContain('Desarrollador 10X con IA');
    expect(html).toContain('AI Engineer');
    expect(html).toContain('Nota media 9,2');
    // Ausente (datos que el CV ya no sostiene)
    expect(html).not.toContain('Francés');
    expect(html).not.toContain('[IIA]');
    expect(html).not.toContain('OpenWebinars');
    expect(html).not.toContain('Mobile App Developer');
    expect(html).not.toContain('matrícula de honor');
    // Nunca teléfono en texto plano
    expect(html).not.toMatch(/\b(?:6\d{8}|7\d{8})\b/);
    expect(html).not.toMatch(/\+\d{2}[ -]?\d{9}/);
  });

  test('la consulta: tamaño acotado y nunca sobre texto sin atenuar', async ({ page }) => {
    // 4 tamaños × 6 escenas con asentamiento de reveal y cámara.
    test.setTimeout(240_000);
    // Misma lista que la producción (query-overlap.ts): no se importa aquí
    // porque e2e compila aparte del alias @/.
    const TEXT_SELECTOR =
      'h1,h2,h3,h4,p,a,button,label,input,textarea,select,li,blockquote,time,span,code,strong,em,small,text';
    interface Probe {
      x: number;
      y: number;
      radius: number;
      corePx: number;
      haloPx: number;
      overlap: boolean;
      opacity: number;
    }
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await page.goto('/');
      await page.waitForTimeout(4500);
      for (let i = 0; i < 6; i++) {
        await scrollToScene(page, i);
        await page.waitForTimeout(1800); // reveal (0,74 s) + atenuación (~0,3 s)
        const probe = await page.evaluate(
          () => (window as unknown as { __queryProbe?: Probe }).__queryProbe ?? null,
        );
        expect(probe, `sonda de la consulta en ${size.width}x${size.height} scene-${i}`).not.toBeNull();
        // Clamp duro del diseño (a DPR 1): núcleo ≤ 14 px y halo ≤ 64 px.
        expect(probe!.corePx, `núcleo en scene-${i} ${size.width}x${size.height}`).toBeLessThanOrEqual(14);
        expect(probe!.haloPx, `halo en scene-${i} ${size.width}x${size.height}`).toBeLessThanOrEqual(64);
        if (probe!.x < 0 || probe!.x > size.width || probe!.y < 0 || probe!.y > size.height) continue;

        // Verificación INDEPENDIENTE del solape: rects reales de texto visibles
        // contra el círculo proyectado (no se fía de la sonda).
        const hits = await page.evaluate(
          ({ x, y, r, selector }) => {
            const items = Array.from(document.querySelectorAll(selector))
              .filter((el) => {
                if (el.getClientRects().length === 0) return false;
                if (el.matches('span,li,text') && (el.textContent ?? '').trim() === '') return false;
                return true;
              })
              .map((el) => ({ el, rect: el.getBoundingClientRect() }))
              .filter(({ rect }) => rect.width > 1 && rect.height > 1);
            return items
              .filter(({ rect }) => {
                const nx = Math.max(rect.left, Math.min(x, rect.right));
                const ny = Math.max(rect.top, Math.min(y, rect.bottom));
                return Math.hypot(nx - x, ny - y) <= r;
              })
              .map(
                ({ el, rect }) =>
                  `${el.tagName} "${(el.textContent ?? '').trim().slice(0, 20)}" [${Math.round(rect.x)},${Math.round(rect.y)} ${Math.round(rect.width)}x${Math.round(rect.height)}]`,
              );
          },
          { x: probe!.x, y: probe!.y, r: probe!.radius, selector: TEXT_SELECTOR },
        );
        if (hits.length > 0) {
          expect(
            probe!.opacity,
            `consulta (${probe!.x},${probe!.y} r=${probe!.radius} op=${probe!.opacity} overlap=${probe!.overlap}) sobre texto en ${size.width}x${size.height} scene-${i}: ${hits.join(' | ')}`,
          ).toBeLessThanOrEqual(0.3);
        }
      }
    }
  });

  test('ningún elemento 3D cruza un titular, lead o formulario con opacidad > 0,3', async ({ page }) => {
    // Barrido de 0 a 1 en pasos de 0,05 (centros de escena + transiciones):
    // la ventana de cada grupo es función del progreso, así que este barrido
    // reproduce EXACTAMENTE lo que se ve en el scroll real (y en el vídeo).
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForFunction(() => document.documentElement.dataset.intro !== undefined, null, {
      timeout: 15000,
    });
    await page.waitForFunction(
      () => document.documentElement.dataset.intro !== 'running',
      null,
      { timeout: 8000 },
    );
    await page.waitForFunction(
      () => (window as unknown as { __visibilityProbe?: unknown }).__visibilityProbe !== undefined,
      null,
      { timeout: 15000 },
    );

    const violations: string[] = [];
    for (let step = 0; step <= 20; step++) {
      const u = step / 20;
      await page.evaluate((progress) => {
        const ids = ['scene-0', 'scene-1', 'scene-2', 'scene-3', 'scene-4', 'scene-5'];
        const centers = ids.map((id) => {
          const el = document.getElementById(id);
          if (el === null) return 0;
          const r = el.getBoundingClientRect();
          return r.top + window.scrollY + r.height / 2;
        });
        const t = progress * (centers.length - 1);
        const i = Math.min(centers.length - 2, Math.floor(t));
        const f = t - i;
        const y = (centers[i] as number) + ((centers[i + 1] as number) - (centers[i] as number)) * f;
        window.scrollTo({ top: Math.max(0, y - window.innerHeight / 2), behavior: 'instant' });
      }, u);
      // Asentamiento: se espera a dos lecturas idénticas de la sonda (la
      // cámara amortigua ~1,5 s y el rect se refresca 10 veces/s), para que
      // el test mida el fotograma en reposo y no un instante transitorio.
      let previous = '';
      for (let attempt = 0; attempt < 30; attempt++) {
        await page.waitForTimeout(200);
        const current = JSON.stringify(
          await page.evaluate(
            () => (window as unknown as { __visibilityProbe?: unknown }).__visibilityProbe,
          ),
        );
        if (attempt >= 3 && current === previous) break;
        previous = current;
      }

      const found = await page.evaluate(() => {
        interface Probe {
          fade: number;
          rect: { x: number; y: number; w: number; h: number } | null;
          scene: number | null;
        }
        const active = Number(document.documentElement.dataset.scene ?? -1);
        // Titulares, leads, formularios y listados visibles (los tipos que
        // la regla protege frente a la invasión 3D: el defecto de la ronda 3
        // era la línea del pipeline cruzando el listado de Trayectoria).
        // La tinta se mide por NODO DE TEXTO (la caja de un h2 ocupa los
        // 1200 px de ancho y falsearía el cruce) y todo se recorta al
        // viewport: lo que no se ve no cruza nada.
        const viewport = { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
        const clip = (r: { x: number; y: number; w: number; h: number }) => {
          const x0 = Math.max(0, r.x);
          const y0 = Math.max(0, r.y);
          const x1 = Math.min(viewport.w, r.x + r.w);
          const y1 = Math.min(viewport.h, r.y + r.h);
          return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
        };
        const texts: Array<{ label: string; rect: { x: number; y: number; w: number; h: number } }> = [];
        for (const el of Array.from(document.querySelectorAll('h1,h2,h3,.t-body,form,main li'))) {
          if (el.getClientRects().length === 0) continue;
          // Ocultos para la vista (misma regla que el test de textos <12 px):
          // el `sr-only` del pipeline tiene rects reales pero no se pinta.
          if (el.closest('.sr-only') !== null) continue;
          const style = getComputedStyle(el);
          if (style.visibility === 'hidden' || style.opacity === '0') continue;
          const label = `${el.tagName} "${(el.textContent ?? '').trim().slice(0, 24)}"`;
          if (el.tagName === 'FORM') {
            const raw = el.getBoundingClientRect();
            const rect = clip({ x: raw.x, y: raw.y, w: raw.width, h: raw.height });
            if (rect.w > 1 && rect.h > 1) texts.push({ label, rect });
            continue;
          }
          // Tinta real: una línea por NODO DE TEXTO (la caja de un h2 ocupa
          // los 1200 px de ancho y la de un `li` incluye contenedores de
          // ancho completo; ambos falsearían el cruce).
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let node = walker.nextNode();
          while (node !== null) {
            if ((node.textContent ?? '').trim() !== '') {
              const range = document.createRange();
              range.selectNode(node);
              for (const raw of Array.from(range.getClientRects())) {
                if (raw.width <= 1 || raw.height <= 1) continue;
                const rect = clip({ x: raw.x, y: raw.y, w: raw.width, h: raw.height });
                if (rect.w > 1 && rect.h > 1) texts.push({ label, rect });
              }
            }
            node = walker.nextNode();
          }
        }

        const hits: string[] = [];
        const probes =
          (window as unknown as { __visibilityProbe?: Record<string, Probe | undefined> })
            .__visibilityProbe ?? {};
        for (const [name, probe] of Object.entries(probes)) {
          if (probe === undefined) continue;
          if (probe.scene !== null && probe.scene !== active && probe.fade > 0.3) {
            hits.push(`${name} invade con fade=${probe.fade} en escena activa ${active}`);
            continue;
          }
          if (probe.fade <= 0.3 || probe.rect === null) continue;
          const g = clip(probe.rect);
          if (g.w <= 1 || g.h <= 1) continue;
          for (const t of texts) {
            const overlap =
              g.x < t.rect.x + t.rect.w &&
              g.x + g.w > t.rect.x &&
              g.y < t.rect.y + t.rect.h &&
              g.y + g.h > t.rect.y;
            if (overlap) {
              hits.push(`${name} (fade=${probe.fade}) cruza ${t.label} · rect ${JSON.stringify(g)}`);
            }
          }
        }
        return { active, hits };
      });
      violations.push(...found.hits.map((h) => `u=${u} escena ${found.active}: ${h}`));
    }
    expect(violations).toEqual([]);
  });

  test('el teaser del chat espera a cambiar de escena y se descarta', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(3000); // antes del umbral de 12 s
    const teaser = page.locator('[data-chat-teaser]');
    await expect(teaser).toHaveCount(0);
    // Cambiar de escena (ya vio la portada) lo habilita.
    await scrollToScene(page, 1);
    await page.waitForTimeout(800);
    await expect(teaser).toBeVisible();
    // Descartable: la X lo quita y no vuelve en la sesión.
    await teaser.getByRole('button').click();
    await expect(teaser).toHaveCount(0);
  });

  test('la intro: ≤ 2,5 s, saltable y una vez por sesión', async ({ page }) => {
    await page.goto('/');
    // El canvas monta tras el primer idle: espera a que la intro exista.
    await page.waitForFunction(() => document.documentElement.dataset.intro !== undefined, null, {
      timeout: 15000,
    });
    if ((await page.evaluate(() => document.documentElement.dataset.intro)) === 'running') {
      // Cualquier rueda la cancela (no espera a los 2,2 s).
      await page.evaluate(() => window.dispatchEvent(new WheelEvent('wheel', { deltaY: 300 })));
    }
    await page.waitForFunction(() => document.documentElement.dataset.intro === 'done', null, {
      timeout: 8000,
    });
    const ms = Number(await page.evaluate(() => document.documentElement.dataset.introMs));
    expect(ms).toBeLessThanOrEqual(2500);
    // Una vez por sesión: recargar no la vuelve a ejecutar.
    await page.goto('/');
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => document.documentElement.dataset.intro)).toBeUndefined();
  });

  test('el build prerenderiza /en y las seis escenas están en el HTML sin JavaScript', async ({
    page,
  }) => {
    // page.request NO ejecuta JavaScript: es el equivalente a un `curl`.
    const es = await page.request.get('/');
    expect(es.status()).toBe(200);
    const esHtml = await es.text();
    for (const id of ['scene-0', 'scene-1', 'scene-2', 'scene-3', 'scene-4', 'scene-5']) {
      expect(esHtml, `escena ${id} en el HTML ES`).toContain(`id="${id}"`);
    }
    expect(esHtml).toContain('<h1');
    expect(esHtml).toContain('hreflang="en"');
    expect(esHtml).toContain('rel="canonical" href="https://cv.tudominio.example/"');
    expect(esHtml).toContain('id="root">'); // contenido ya dentro del root

    const en = await page.request.get('/en');
    expect(en.status()).toBe(200);
    const enHtml = await en.text();
    expect(enHtml).toContain('<html lang="en"');
    expect(enHtml).not.toContain('<html lang="es"');
    // Titulares en inglés (Proyectos→Projects, Trayectoria→Path, Hablemos→Contact)
    expect(enHtml).toContain('>Projects<');
    expect(enHtml).toContain('>Path<');
    expect(enHtml).toContain('>Contact<');
    expect(enHtml).toContain('rel="canonical" href="https://cv.tudominio.example/en"');
    expect(enHtml).toContain('hreflang="es"');
    for (const id of ['scene-0', 'scene-1', 'scene-2', 'scene-3', 'scene-4', 'scene-5']) {
      expect(enHtml, `escena ${id} en el HTML EN`).toContain(`id="${id}"`);
    }
  });

  test('el foco de teclado recorre las seis escenas y los paneles', async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForFunction(() => document.documentElement.dataset.intro !== 'running', null, {
      timeout: 15000,
    });

    /** Foco actual: clave identificativa + si se ve + si lleva indicador. */
    const probe = () =>
      page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (el === null || el === document.body) return null;
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return {
          key: [
            el.tagName,
            el.getAttribute('aria-label') ?? '',
            el.id ?? '',
            el.hasAttribute('data-traj-index') ? 'data-traj-index' : '',
            (el.textContent ?? '').trim().slice(0, 24),
          ].join('|'),
          visible:
            rect.width > 0 &&
            rect.height > 0 &&
            style.visibility !== 'hidden' &&
            rect.bottom > 0 &&
            rect.top < window.innerHeight,
          outline: style.outlineStyle !== 'none' || style.boxShadow !== 'none',
        };
      });

    // Recorrido de TAB por toda la página: el navegador desplaza el foco a la
    // vista de forma ASÍNCRONA (y Lenis suaviza el scroll), así que se espera
    // a que asiente antes de medir.
    const visited = new Set<string>();
    const noIndicator = new Set<string>();
    const offscreen = new Set<string>();
    let invisible = 0;
    for (let i = 0; i < 170; i++) {
      await page.keyboard.press('Tab');
      let info: Awaited<ReturnType<typeof probe>> = null;
      for (let attempt = 0; attempt < 15; attempt++) {
        info = await probe();
        if (info === null || info.visible) break;
        await page.waitForTimeout(80);
      }
      if (info === null) continue;
      const first = !visited.has(info.key);
      visited.add(info.key);
      // Solo se valora la PRIMERA visita de cada foco: en las repeticiones el
      // scroll de vuelta (Lenis) puede aún no haber asentado.
      if (!info.visible && first) {
        invisible += 1;
        offscreen.add(info.key);
      }
      if (!info.outline) noIndicator.add(info.key);
    }

    const joined = [...visited].join('\n');
    expect(
      invisible,
      `focos fuera de pantalla: ${[...offscreen].join(' · ')}`,
    ).toBe(0);
    expect([...noIndicator], 'todo foco tiene indicador visible').toEqual([]);
    expect(joined, 'enlace de salto').toContain('Saltar al contenido');
    expect(joined, 'marcadores de escena').toContain('Inicio');
    expect(joined, 'marcadores de escena').toContain('Contacto');
    expect(joined, 'CTA de la escena 0').toContain('Hablar con Rafita');
    expect(joined, 'proyectos de la escena 1').toMatch(/Rag-Evals|AePTIC|Proyecto/i);
    expect(joined, 'entradas de trayectoria').toContain('data-traj-index|');
    expect(joined, 'formulario de contacto').toMatch(/c-name|c-email|c-msg/);
    expect(joined, 'lanzador del chat').toMatch(/asistente|chat/i);

    // Panel con teclado: Enter abre y Escape devuelve el foco al origen.
    await page.evaluate(() => window.scrollTo(0, 0));
    const opener = page.locator('[data-traj-index="0"]');
    await opener.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(600);
    const insidePanel = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return el !== null && el.closest('[role="dialog"]') !== null;
    });
    expect(insidePanel, 'el foco entra en el panel abierto').toBe(true);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    const backToOpener = await page.evaluate(
      () => document.activeElement?.getAttribute('data-traj-index') === '0',
    );
    expect(backToOpener, 'Escape devuelve el foco al disparador').toBe(true);
  });

  test('el CTA dirige la consulta al chat y el panel abre enfocando la entrada', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForFunction(() => document.documentElement.dataset.intro !== 'running', null, {
      timeout: 15000,
    });
    await page.waitForFunction(() => window.__queryProbe !== undefined, null, { timeout: 15000 });

    await page.getByRole('button', { name: /Hablar con Rafita/i }).click();

    // 1 · El panel abre CON EL FOCO en el campo de entrada.
    const textarea = page.locator('.chat-window textarea');
    await expect(textarea).toBeVisible();
    await expect(textarea).toBeFocused();

    // 2 · La consulta abandona el playhead del scroll y llega al chat
    //     (micro-momento): su sonda se acerca al ancla en < 120 px.
    await page.waitForFunction(
      () => {
        const probe = (window as unknown as { __queryProbe?: { x: number; y: number } })
          .__queryProbe;
        const anchorEl = document.querySelector('.chat-window textarea');
        if (probe === undefined || anchorEl === null) return false;
        const rect = anchorEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        return Math.hypot(probe.x - cx, probe.y - cy) < 120;
      },
      null,
      { timeout: 10000 },
    );

    // 3 · Caduca sola: la consulta regresa a su sitio del scroll.
    await page.waitForFunction(
      () => {
        const probe = (window as unknown as { __queryProbe?: { x: number; y: number } })
          .__queryProbe;
        const anchorEl = document.querySelector('.chat-window textarea');
        if (probe === undefined || anchorEl === null) return false;
        const rect = anchorEl.getBoundingClientRect();
        return Math.hypot(probe.x - (rect.left + rect.width / 2), probe.y - (rect.top + rect.height / 2)) > 300;
      },
      null,
      { timeout: 15000 },
    );
  });

  test('reduced-motion: la consulta es un fotograma estático, sin canvas', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => document.documentElement.dataset.mode)).toBe('static');
    expect(await page.locator('canvas').count()).toBe(0);
    const box = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('[data-static-query]');
      if (el === null) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    });
    // Mismo aspecto que en 3D: halo de 64 px y núcleo de 14 px, fijos.
    expect(box).toEqual({ w: 64, h: 64 });
  });

  test('axe-core: sin violaciones críticas ni serias', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(5000);
    await page.addScriptTag({ content: axe.source });
    const violations = await page.evaluate(async () => {
      // @ts-expect-error axe se inyecta arriba
      const results = await window.axe.run(document, {
        resultTypes: ['violations'],
      });
      return results.violations
        .filter((v: { impact: string }) => v.impact === 'critical' || v.impact === 'serious')
        .map((v: { id: string; impact: string; nodes: unknown[] }) => `${v.impact}:${v.id}×${v.nodes.length}`);
    });
    expect(violations).toEqual([]);
  });

  test('la luminancia media del canvas no supera 0,12 en oscuro', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(5500);
    await page.waitForFunction(() => document.documentElement.dataset.intro !== 'running');
    const luminance = await sampleScreenshot(
      page,
      { x: 0, y: 0, width: 1440, height: 900 },
      `function (data) {
        let sum = 0;
        let n = 0;
        for (let i = 0; i < data.length; i += 4) {
          sum += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
          n++;
        }
        return sum / n;
      }`,
    );
    expect(luminance).toBeLessThanOrEqual(0.12);
  });
});
