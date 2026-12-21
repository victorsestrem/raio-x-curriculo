import { expect, test, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const fixture = (name: string) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));

async function choose(page: Page, name: string) {
  await page.getByLabel(/Escolher arquivo/).setInputFiles(fixture(name));
}
const card = (page: Page) => page.getByRole('region', { name: 'Leitura pelo robô de RH' });

test.describe('ATS readability check', () => {
  test('finds nothing to fix in a one-column resume, with no job pasted', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('./');
    await expect(card(page)).toHaveCount(0);
    await choose(page, 'us-right-dates.pdf');

    await expect(card(page)).toContainText('Não achamos nada que costume atrapalhar');
    await expect(page.getByRole('status')).toContainText('Não achamos nada a consertar');
    await expect(card(page).getByRole('list', { name: 'O que consertar' })).toHaveCount(0);
    // What is fine is folded away, one click from sight.
    const fine = card(page).getByRole('list', { name: 'Sem problema' });
    await expect(fine).toBeHidden();
    await card(page)
      .getByText(/^Sem problema/)
      .click();
    await expect(fine).toContainText('Não achamos duas colunas');
    expect(errors, 'no CSP violation or page error').toEqual([]);
  });

  test('says two columns can be mixed up and how to fix it', async ({ page }) => {
    await page.goto('./');
    await choose(page, 'us-two-column.pdf');

    await expect(page.getByRole('status')).toContainText('pode ler errado 1 ponto');
    const toFix = card(page).getByRole('list', { name: 'O que consertar' });
    await expect(toFix.getByRole('listitem')).toHaveCount(1);
    await expect(toFix).toContainText('Duas colunas');
    await expect(toFix).toContainText('Problema');
    await expect(toFix).toContainText('Como consertar: Passe tudo para uma coluna só');

    // The score joins the check; the check stays, and there is still only one score.
    await page.getByLabel('Texto da vaga').fill('Requirements:\n- Kubernetes\n- Python');
    await page.getByRole('button', { name: 'Ver meu raio-x' }).click();
    await expect(page.getByTestId('match-score')).toHaveText('100/100');
    await expect(card(page)).toBeVisible();
  });

  test('explains a PDF made of an image, and clears it with the next file', async ({ page }) => {
    await page.goto('./');
    await choose(page, 'us-image-only.pdf');

    await expect(page.getByRole('status')).toContainText('parece uma imagem');
    await expect(card(page)).toContainText('pode não ler nada');
    await expect(card(page)).toContainText('Texto em imagem');
    await expect(card(page)).toContainText('Salvar como PDF');

    await choose(page, 'us-one-column.docx');
    await expect(card(page)).toContainText('Não achamos nada que costume atrapalhar');
    await expect(card(page)).not.toContainText('Salvar como PDF');
  });

  test('shows the resume it read in the place of the example', async ({ page }) => {
    const example = page.getByRole('complementary', { name: /^Exemplo de currículo inventado/ });
    const read = page.getByRole('complementary', { name: 'Seu currículo, como foi lido' });
    await page.goto('./');
    await expect(example).toBeVisible();
    await expect(example).not.toContainText('Exemplo, com dados inventados');

    await choose(page, 'us-one-column.docx');
    await expect(read).toContainText('Jane Doe');
    await expect(read).not.toContainText('a vaga pede');
    await expect(read.locator('.mark-blue, .mark-amber')).toHaveCount(0);
    await expect(page.getByText('Fulana de Tal')).toHaveCount(0);

    // With nothing read to show, the example comes back, and says what it is.
    await choose(page, 'us-image-only.pdf');
    await expect(read).toHaveCount(0);
    await expect(example).toContainText('Exemplo, com dados inventados');
  });
});
