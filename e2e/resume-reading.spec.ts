import { expect, test, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const fixture = (name: string) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));

/** Collects CSP violations and page errors: reading must work under the production CSP. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Network requests other than the page's own files: the resume must never leave the browser. */
function watchRequests(page: Page): string[] {
  const outside: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.hostname !== 'localhost' && url.protocol !== 'data:' && url.protocol !== 'blob:') {
      outside.push(request.url());
    }
  });
  return outside;
}

test.describe('reading a resume', () => {
  test('reads a PDF in the browser and shows what it found', async ({ page }) => {
    const errors = watchErrors(page);
    const outside = watchRequests(page);
    await page.goto('./');

    await page.getByLabel(/Escolher arquivo/).setInputFiles(fixture('br-one-column.pdf'));

    const status = page.getByRole('status');
    await expect(status).toContainText('Lemos o currículo de Fulana de Tal');
    await expect(status).toContainText('2 experiências');
    await expect(status).toContainText('1 formação');
    expect(errors, 'no CSP violation or page error').toEqual([]);
    expect(outside, 'no request leaves the browser').toEqual([]);
  });

  test('reads a Word file in the browser and shows what it found', async ({ page }) => {
    const errors = watchErrors(page);
    const outside = watchRequests(page);
    await page.goto('./');

    await page.getByLabel(/Escolher arquivo/).setInputFiles(fixture('us-one-column.docx'));

    const status = page.getByRole('status');
    await expect(status).toContainText('Lemos o currículo de Jane Doe');
    await expect(status).toContainText('2 experiências');
    expect(errors, 'no CSP violation or page error').toEqual([]);
    expect(outside, 'no request leaves the browser').toEqual([]);
  });

  test('explains that a PDF made of an image cannot be read', async ({ page }) => {
    await page.goto('./');
    await page.getByLabel(/Escolher arquivo/).setInputFiles(fixture('us-image-only.pdf'));
    await expect(page.getByRole('status')).toContainText('parece uma imagem');

    // The input is cleared after each read, so the same file can be chosen again.
    await expect(page.locator('#resume-file')).toHaveValue('');
    await page.getByLabel(/Escolher arquivo/).setInputFiles(fixture('br-one-column.pdf'));
    await expect(page.getByRole('status')).toContainText('Fulana de Tal');
    await page.getByLabel(/Escolher arquivo/).setInputFiles(fixture('us-image-only.pdf'));
    await expect(page.getByRole('status')).toContainText('parece uma imagem');
  });
});
