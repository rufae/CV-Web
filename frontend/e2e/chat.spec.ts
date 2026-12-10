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
