import { expect, test } from '@playwright/test';

test.describe('entry page', () => {
  test('shows the headline and the resume drop zone', async ({ page }) => {
    // Catches CSP violations and React hydration mismatches alike.
    const consoleErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => consoleErrors.push(error.message));

    await page.goto('./');

    await expect(page).toHaveTitle(/Raio-X do Currículo/);
    await expect(
      page.getByRole('heading', { level: 1, name: /Seu currículo, lido como o recrutador lê/ }),
    ).toBeVisible();

    const fileInput = page.getByLabel(/Escolher arquivo/);
    await expect(fileInput).toHaveAttribute('type', 'file');
    await expect(fileInput).toHaveAttribute('accept', /\.pdf/);
    await expect(fileInput).toHaveAttribute('accept', /\.docx/);

    await expect(page.getByRole('radio', { name: /BR/ })).toBeChecked();
    await expect(page.getByRole('button', { name: 'Ver meu raio-x' })).toBeVisible();

    expect(consoleErrors, 'no CSP violation or hydration error').toEqual([]);
  });

  test('ships the page as HTML before JavaScript runs', async ({ request }) => {
    const response = await request.get('./');
    expect(response.ok()).toBe(true);
    expect(await response.text()).toContain('lido como o');
  });
});
