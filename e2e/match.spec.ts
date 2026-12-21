import { expect, test, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const fixture = (name: string) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));

/** A made-up job ad: three terms the fixture resume has, one under another name, one missing. */
const JOB = `Analista de Dados — Loja Exemplo (fictícia)

Requisitos:
- SQL e Power BI
- Dashboards para a diretoria
- Tableau

Diferenciais:
- Python
- Espanhol
`;

async function readFixtureResume(page: Page) {
  await page.goto('./');
  await page.getByLabel(/Escolher arquivo/).setInputFiles(fixture('br-one-column.pdf'));
  await expect(page.getByRole('status')).toContainText('Lemos o currículo de Fulana de Tal');
}

test.describe('matching a resume to a job', () => {
  test('shows the score, the three lists and the highlighted resume', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await readFixtureResume(page);
    await page.getByLabel('Texto da vaga').fill(JOB);
    await page.getByRole('button', { name: 'Ver meu raio-x' }).click();

    const result = page.getByRole('region', { name: 'Nota de aderência à vaga' });
    await expect(result).toBeVisible();
    // Required: role, SQL, Power BI (have) + dashboards (other name, half) + Tableau (missing) = 7
    // of 10; nice to have: Python and Spanish (have) = 2 of 2. 9 of 12 → 75.
    await expect(page.getByTestId('match-score')).toHaveText('75/100');
    // The focused title carries the score for screen readers.
    await expect(
      page.getByRole('heading', { name: /^Nota de aderência à vaga\s*\(75 de 100\)$/ }),
    ).toBeFocused();

    const list = (name: RegExp) => result.getByRole('list', { name });
    await expect(list(/^Tem ·/)).toContainText('Power BI');
    await expect(list(/^Tem ·/)).toContainText('Python');
    await expect(list(/^Tem com outro nome/)).toContainText('Dashboards');
    await expect(list(/^Tem com outro nome/)).toContainText(/painéis/i);
    await expect(list(/^Falta/)).toContainText('Tableau');

    const resume = page.getByRole('complementary', { name: /Seu currículo, com os termos/ });
    await expect(resume.locator('.mark-blue', { hasText: 'Power BI' }).first()).toBeVisible();
    await expect(resume.locator('.mark-amber', { hasText: /painéis/i }).first()).toBeVisible();

    expect(errors, 'no CSP violation or page error').toEqual([]);
  });

  test('asks for what is missing before showing a result', async ({ page }) => {
    await page.goto('./');
    const button = page.getByRole('button', { name: 'Ver meu raio-x' });
    const alert = page.getByRole('alert');

    await button.click();
    await expect(alert).toContainText('Escolha seu currículo primeiro');

    await page.getByLabel(/Escolher arquivo/).setInputFiles(fixture('br-one-column.pdf'));
    await expect(page.getByRole('status')).toContainText('Fulana de Tal');
    // Choosing the resume clears the note that asked for it.
    await expect(alert).toHaveCount(0);
    await button.click();
    await expect(alert).toContainText('Cole o texto da vaga');

    await page.getByLabel('Texto da vaga').fill('SQL '.repeat(5_001));
    await button.click();
    await expect(alert).toContainText('passa de 20 mil caracteres');
    await expect(page.getByTestId('match-score')).toHaveCount(0);

    await page.getByLabel('Texto da vaga').fill(JOB);
    await button.click();
    await expect(alert).toHaveCount(0);
    await expect(page.getByTestId('match-score')).toBeVisible();
  });
});
