import { expect, test } from '@playwright/test';

test('el chat responde con streaming, fuentes y feedback', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Abrir el asistente' }).click();
  const chat = page.getByRole('dialog');
  await chat.getByRole('button', { name: '¿Qué proyectos de IA ha desarrollado Rafael?' }).click();

  await expect(chat.getByText('AePTIC').first()).toBeVisible();
  await expect(chat.getByLabel('Fuentes consultadas')).toBeVisible();

  await chat.getByRole('button', { name: 'Respuesta útil' }).click();
});

test('rechaza preguntas fuera de dominio y ofrece contacto', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Abrir el asistente' }).click();
  const chat = page.getByRole('dialog');

  const input = chat.getByRole('textbox', { name: 'Escribe tu pregunta…' });
  await input.fill('¿Cuál es la capital de Francia?');
  await input.press('Enter');

  await expect(
    chat.getByRole('group', { name: 'Conversación' }).getByText(/No dispongo de esa información/),
  ).toBeVisible();
  await expect(chat.getByRole('link', { name: 'Usa el formulario de contacto' })).toBeVisible();

  // El recorrido se corta en guardarraíles (paso 2) con color de peligro y
  // la sonda3D confirma el estado `refused` en la consulta.
  await expect(chat.locator('.journey-step[data-state="danger"]')).toHaveCount(1);
  await expect
    .poll(() => page.evaluate(() => window.__queryProbe?.stage), { timeout: 10_000 })
    .toBe('refused');
});

test('la consulta recorre el pipeline en vivo y el trazador del chat lo cuenta', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.intro !== 'running', null, {
    timeout: 15_000,
  });
  await page.getByRole('button', { name: 'Abrir el asistente' }).click();
  const chat = page.getByRole('dialog');
  const input = chat.getByRole('textbox', { name: 'Escribe tu pregunta…' });
  await input.fill('¿Qué proyectos de IA ha desarrollado Rafael?');

  await input.press('Enter');

  // 1 · El trazador del chat aparece con los cuatro pasos del pipeline.
  const steps = chat.locator('.journey-step');
  await expect(steps).toHaveCount(4);

  // 2 · El recorrido llega al final (se apaga solo tras la respuesta).
  await expect
    .poll(
      async () =>
        page.evaluate(
          () =>
            (window as unknown as { __journeyLog?: string[] }).__journeyLog?.includes('done') ===
            true,
        ),
      { timeout: 30_000 },
    )
    .toBe(true);

  // El módulo registra cada cambio de etapa (un muestreo por fotograma
  // perdería las etapas que duran milisegundos con el backend de test).
  const stages = await page.evaluate(
    () => (window as unknown as { __journeyLog?: string[] }).__journeyLog ?? [],
  );
  // Recorrido mínimo: recuperación → guardarraíles → respuesta → done.
  for (const required of ['retrieval', 'guards', 'response', 'done']) {
    expect(stages, `etapas vistas: ${stages.join(' → ')}`).toContain(required);
  }
  expect(stages.indexOf('guards')).toBeGreaterThan(stages.indexOf('retrieval'));
  expect(stages.indexOf('response')).toBeGreaterThan(stages.indexOf('guards'));

  // 3 · El trazador DOM pinta el recorrido (pasos hechos + activo).
  await expect(
    chat.locator('.journey-step[data-state="done"], .journey-step[data-state="active"]').first(),
  ).toBeVisible();

  // 4 · El recorrido se apaga solo: el trazador desaparece.
  await expect(steps).toHaveCount(0, { timeout: 30_000 });
});

test('el tema se conmuta en la versión simple y persiste', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Ver versión simple' }).click();
  await page.getByRole('button', { name: 'Activar tema oscuro' }).click();

  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.getByRole('button', { name: 'Activar tema claro' })).toBeVisible();

  // La preferencia se recuerda: al volver (versión simple) sigue en oscuro.
  await page.reload();
  await page.getByRole('button', { name: 'Ver versión simple' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('el formulario valida antes de enviar', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    document.getElementById('scene-5')?.scrollIntoView();
  });
  // Hay dos 'Enviar mensaje' en la página (CTA del hero y submit del
  // formulario): se acota al formulario de contacto.
  await page.locator('form:has(#c-name) button[type="submit"]').click();

  const nameIsInvalid = await page
    .locator('#c-name')
    .evaluate((element) => !(element as HTMLInputElement).checkValidity());
  expect(nameIsInvalid).toBe(true);
});
