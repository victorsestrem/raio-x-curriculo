import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const fixture = (name: string) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));
const card = (page: Page) => page.getByRole('region', { name: 'Baixar o currículo' });
const readResume = (page: Page) =>
  page.getByRole('complementary', { name: 'Seu currículo, como foi lido' });

async function choose(
  page: Page,
  file: Parameters<ReturnType<Page['locator']>['setInputFiles']>[0],
) {
  await page.getByLabel(/Escolher arquivo/).setInputFiles(file);
}

async function download(page: Page, kind: 'Word' | 'PDF') {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    card(page)
      .getByRole('button', { name: `Baixar em ${kind}` })
      .click(),
  ]);
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
}

test.describe('downloading the resume', () => {
  for (const { fixtureName, format, names, title, dates } of [
    {
      fixtureName: 'br-one-column.pdf',
      format: 'BR',
      names: { Word: 'curriculo-fulana-de-tal.docx', PDF: 'curriculo-fulana-de-tal.pdf' },
      title: 'Mercado Exemplo (fictícia)',
      dates: 'Redução de 18% na ruptura de estoque com alertas semanais em SQL',
    },
    {
      fixtureName: 'us-two-column.pdf',
      format: 'US',
      names: { Word: 'resume-jane-doe.docx', PDF: 'resume-jane-doe.pdf' },
      title: 'Example Logistics',
      dates: 'Cut checkout latency by 35% by moving fraud checks off the request path',
    },
  ] as const) {
    test(`writes Word and PDF in the ${format} format, and the app reads them back`, async ({
      page,
    }) => {
      const errors: string[] = [];
      const outside: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (url.hostname !== 'localhost' && !['data:', 'blob:'].includes(url.protocol)) {
          outside.push(request.url());
        }
      });

      await page.goto('./');
      await expect(card(page)).toHaveCount(0);
      await choose(page, fixture(fixtureName));
      await page.locator(`label[for="format-${format.toLowerCase()}"]`).click();
      const original = await readResume(page).innerText();

      for (const kind of ['Word', 'PDF'] as const) {
        const file = await download(page, kind);
        expect(file.name).toBe(names[kind]);
        await expect(page.locator('#download-status')).toContainText(`Pronto: ${names[kind]}`);

        // The proof is the app itself: it reads its own file and finds the same resume.
        await choose(page, {
          name: file.name,
          mimeType: 'application/octet-stream',
          buffer: file.bytes,
        });
        await expect(readResume(page)).toContainText(title);
        await expect(readResume(page)).toContainText(dates);
        expect(await readResume(page).innerText()).toBe(original);
        await expect(page.getByRole('region', { name: 'Leitura pelo robô de RH' })).toContainText(
          'Não achamos nada que costume atrapalhar',
        );
      }
      expect(errors, 'no CSP violation or page error').toEqual([]);
      expect(outside, 'no request leaves the browser').toEqual([]);
    });
  }

  test('publishes the license of the font that goes into the PDF', async ({ request }) => {
    const license = await request.get('./licenses/Roboto-OFL.txt');
    expect(license.ok()).toBe(true);
    expect(await license.text()).toMatch(/Roboto Project Authors[\s\S]*SIL OPEN FONT LICENSE/);
  });

  test('says why a PDF made of an image has no download', async ({ page }) => {
    await page.goto('./');
    await choose(page, fixture('us-image-only.pdf'));
    await expect(card(page)).toContainText('o seu PDF é uma imagem');
    await expect(card(page).getByRole('button')).toHaveCount(0);
  });

  test('keeps the rest of the page when the download does not load', async ({ page }) => {
    await page.route('**/assets/DownloadCard-*', (route) => route.abort());
    await page.goto('./');
    await choose(page, fixture('br-one-column.docx'));
    await expect(page.getByRole('alert')).toContainText('Não conseguimos carregar o download');
    await expect(readResume(page)).toContainText('Fulana de Tal');
  });

  test('says when the file could not be made, and tries again', async ({ page }) => {
    await page.goto('./');
    await choose(page, fixture('br-one-column.docx'));
    await expect(card(page)).toBeVisible();
    // The library is only loaded by the click: with no connection it does not arrive.
    await page.route('**/assets/**', (route) => route.abort());
    await card(page).getByRole('button', { name: 'Baixar em PDF' }).click();
    await expect(page.locator('#download-status')).toContainText('Confira a internet');

    // Another format is another file: the message about the last one goes away.
    await page.locator('label[for="format-us"]').click();
    await expect(card(page)).toContainText('modelo EUA');
    await expect(page.locator('#download-status')).toBeEmpty();
  });
});
