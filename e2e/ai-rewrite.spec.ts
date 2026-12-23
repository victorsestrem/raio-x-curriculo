import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Document, Packer, Paragraph } from 'docx';

const fixture = (name: string) => fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));

const JOB = `Analista de Dados — Loja Exemplo (fictícia)

Requisitos:
- SQL e Power BI
- Dashboards para a diretoria
- Tableau
`;

/** Contact details of the fictional resume in `br-one-column.pdf`: none of it may reach the AI. */
const CONTACT = ['Fulana', 'fulana.de.tal@example.com', '90000-0000', 'Curitiba', 'linkedin'];

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

interface ResumeItem {
  readonly id: string;
  readonly text: string;
}
interface SentResume {
  readonly resume: { readonly experiences: readonly { readonly bullets: readonly ResumeItem[] }[] };
}

/**
 * A fake OpenRouter, in the browser context so the sign-in window is covered too: no request
 * leaves the machine. It answers the sign-in with a code, the code with a key, and a rewrite
 * request with one honest sentence and one that invents a tool and a number.
 */
async function fakeOpenRouter(context: BrowserContext) {
  const sent: string[] = [];
  await context.route('https://openrouter.ai/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS });
    } else if (url.pathname === '/auth') {
      // Only the code comes back, as OpenRouter's guide promises: the page must not need `state`.
      const back = new URL(url.searchParams.get('callback_url') ?? '');
      back.searchParams.set('code', 'test-code');
      await route.fulfill({ status: 302, headers: { location: back.href } });
    } else if (url.pathname === '/api/v1/auth/keys') {
      expect(request.postDataJSON()).toMatchObject({ code: 'test-code' });
      await route.fulfill({ headers: CORS, json: { key: 'sk-or-v1-fake' } });
    } else if (url.pathname === '/api/v1/chat/completions') {
      const body = request.postData() ?? '';
      sent.push(body);
      const messages = (JSON.parse(body) as { messages: { content: string }[] }).messages;
      const data = JSON.parse(messages[1]?.content ?? '{}') as SentResume;
      const bullets = data.resume.experiences.flatMap((job) => job.bullets);
      const stock = bullets.find((item) => item.text.includes('18%'));
      const panels = bullets.find((item) => item.text.includes('Power BI'));
      const answer = {
        summary: '',
        bullets: [
          {
            id: panels?.id,
            text: 'Criei painéis de vendas no Tableau que subiram a margem em 40%',
          },
          { id: stock?.id, text: 'Reduzi em 18% a ruptura de estoque com alertas semanais em SQL' },
        ],
        questions: ['Você já usou Tableau no trabalho?'],
      };
      await route.fulfill({
        headers: CORS,
        json: { choices: [{ message: { content: JSON.stringify(answer) } }] },
      });
    } else {
      await route.fulfill({ status: 404, headers: CORS });
    }
  });
  return sent;
}

async function compare(page: Page) {
  await page.goto('./');
  await page.getByLabel(/Escolher arquivo/).setInputFiles(fixture('br-one-column.pdf'));
  await expect(page.getByRole('status')).toContainText('Lemos o currículo de Fulana de Tal');
  await page.getByLabel('Texto da vaga').fill(JOB);
  await page.getByRole('button', { name: 'Ver meu raio-x' }).click();
  await expect(page.getByRole('region', { name: 'Nota de aderência à vaga' })).toBeVisible();
}

const card = (page: Page) => page.getByRole('region', { name: 'Melhorar com IA' });

test.describe('rewriting with AI', () => {
  test('signs in to OpenRouter, reviews each sentence and downloads the accepted ones', async ({
    page,
    context,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    const sent = await fakeOpenRouter(context);
    await compare(page);

    const [popup] = await Promise.all([
      page.waitForEvent('popup'),
      page.getByRole('button', { name: 'Conectar com a OpenRouter' }).click(),
    ]);
    await popup.waitForEvent('close');
    await expect(page.getByText('Conectado à OpenRouter.')).toBeVisible();

    // Step 1 only offers the preview; nothing can be sent before it is seen.
    await expect(
      card(page).getByRole('button', { name: 'Reescrever com a OpenRouter' }),
    ).toHaveCount(0);
    await card(page).getByRole('button', { name: 'Ver o que vai para a IA' }).click();
    await expect(card(page).getByLabel('Seu nome, para tirar do texto')).toHaveValue(
      'Fulana de Tal',
    );
    await expect(card(page).getByText('Isto é o que vai para a IA.')).toBeFocused();
    await expect(card(page)).toContainText('Não tiramos nada.');
    const edited = 'Painéis de vendas no Power BI para 30 gerentes, editado na prévia';
    await card(page).getByLabel('Experiência 1, frase 1').fill(edited);
    await card(page).getByRole('button', { name: 'Reescrever com a OpenRouter' }).click();
    const review = card(page).getByRole('list', { name: 'Frases novas' });
    await expect(review.getByRole('listitem')).toHaveCount(2);

    // What went is what the preview showed: the edited text, without the contact details.
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain(edited);
    for (const piece of CONTACT) expect(sent[0]).not.toContain(piece);

    const invented = review.getByRole('listitem').filter({ hasText: 'Tableau' });
    await expect(invented).toContainText(
      'Confira antes de aceitar: “Tableau” e “40%” não estão no seu currículo.',
    );
    await expect(card(page)).toContainText('Você já usou Tableau no trabalho?');
    await expect(invented.getByRole('button', { name: 'Aceitar' })).toHaveAccessibleDescription(
      /Confira antes de aceitar/,
    );

    const score = card(page).getByTestId('rewrite-score');
    const before = await score.innerText();
    await review
      .getByRole('listitem')
      .filter({ hasText: 'Reduzi em 18%' })
      .getByRole('button', { name: 'Aceitar' })
      .click();
    await review.getByRole('listitem').filter({ hasText: 'Reduzi em 18%' }).getByRole('button', {
      name: 'Aceitar',
      pressed: true,
    });

    const download = page.getByRole('region', { name: 'Baixar o currículo' });
    await expect(download).toContainText('com as frases que você aceitou');
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      download.getByRole('button', { name: 'Baixar em Word' }).click(),
    ]);
    const bytes = await readFile(await file.path());

    // The app reads its own file back: the accepted sentence is in, the refused one is not.
    await page.getByLabel(/Escolher arquivo/).setInputFiles({
      name: file.suggestedFilename(),
      mimeType: 'application/octet-stream',
      buffer: bytes,
    });
    const read = page.getByRole('complementary', { name: 'Seu currículo, como foi lido' });
    await expect(read).toContainText('Reduzi em 18% a ruptura de estoque');
    await expect(read).toContainText('Painéis de vendas no Power BI usados por 30 gerentes');
    await expect(read).not.toContainText('Tableau');
    expect(before).toMatch(/Nota: \d+ antes, \d+ com as frases aceitas\./);
    expect(errors).toEqual([]);
  });

  test('copies the prompt with no account and reads the answer pasted back', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const outside: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).hostname !== 'localhost') outside.push(request.url());
    });
    await compare(page);

    await card(page).getByRole('button', { name: 'Ver o que vai para a IA' }).click();
    await expect(card(page)).toContainText(
      'Para enviar direto, conecte a OpenRouter no começo da página.',
    );
    await card(page).getByLabel('Resumo').fill('Analista de dados, resumo editado na prévia.');
    await card(page).getByRole('button', { name: 'Copiar o pedido' }).click();
    await expect(card(page)).toContainText('Pedido copiado.');
    // A string, so the e2e project (no DOM types) still compiles.
    const copied = await page.evaluate<string>('navigator.clipboard.readText()');
    expect(copied).toContain('Never add a fact that is not in the resume');
    expect(copied).toContain('Analista de dados, resumo editado na prévia.');
    expect(copied).toContain('Redução de 18% na ruptura de estoque');
    for (const piece of CONTACT) expect(copied).not.toContain(piece);
    // A change after copying makes the clipboard old, and the screen says so.
    const summary = card(page).getByLabel('Resumo');
    await summary.fill('Outro resumo.');
    await expect(card(page)).toContainText('O texto mudou. Copie de novo.');
    await summary.fill('Analista de dados, resumo editado na prévia.');
    await expect(card(page)).toContainText('Pedido copiado.');

    const id = /"id": "(w\d+\.\d+)",\s*"text": "Redução de 18%/u.exec(copied)?.[1];
    const pasted = `Aqui está:\n\`\`\`json\n${JSON.stringify({
      summary: 'Analista de dados com Power BI e SQL.',
      bullets: [{ id, text: 'Reduzi em 18% a ruptura de estoque com alertas em SQL' }],
      questions: [],
    })}\n\`\`\``;
    await card(page).getByLabel('Resposta da IA').fill(pasted);
    await card(page).getByRole('button', { name: 'Ler a resposta' }).click();

    const review = card(page).getByRole('list', { name: 'Frases novas' });
    await expect(review.getByRole('listitem')).toHaveCount(2);
    await expect(review.getByRole('listitem', { name: 'Resumo' })).toContainText(
      'Analista de dados com Power BI e SQL.',
    );
    await card(page).getByLabel('Resposta da IA').fill('não sei');
    await card(page).getByRole('button', { name: 'Ler a resposta' }).click();
    await expect(card(page)).toContainText('A resposta não veio no formato pedido.');
    expect(outside).toEqual([]);
  });

  test('fills the name field with a guess when the reader found no name', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('./');
    await page.getByLabel(/Escolher arquivo/).setInputFiles({
      name: 'sem-nome.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: await namelessDocx(),
    });
    await expect(
      page.getByRole('complementary', { name: 'Seu currículo, como foi lido' }),
    ).toContainText('Analista de BI com foco em Dados');
    await page.getByLabel('Texto da vaga').fill(JOB);
    await page.getByRole('button', { name: 'Ver meu raio-x' }).click();

    await card(page).getByRole('button', { name: 'Ver o que vai para a IA' }).click();
    const name = card(page).getByLabel('Seu nome, para tirar do texto');
    await expect(name).toHaveValue('Ana Souza');
    await expect(card(page).getByLabel('Resumo')).toHaveValue(
      'Analista de BI com foco em Dados e painéis.',
    );
    await card(page).getByRole('button', { name: 'Copiar o pedido' }).click();
    const copied = await page.evaluate<string>('navigator.clipboard.readText()');
    expect(copied).not.toMatch(/(?<!\p{L})Ana(?!\p{L})|Souza|dados\.analista/u);
    expect(copied).toContain('Analista de BI');
  });
});

/** A made-up resume whose header the reader does not take as a name. */
async function namelessDocx(): Promise<Buffer> {
  const lines = [
    'Ana Souza - Analista de BI',
    'dados.analista@example.com',
    'Resumo',
    'Analista de BI com foco em Dados e painéis.',
    'Experiência Profissional',
    'Analista de BI — Mercado Exemplo (fictícia)',
    'mar/2021 – atual',
    'Painéis de vendas no Power BI usados por 30 gerentes',
  ];
  const doc = new Document({
    sections: [{ children: lines.map((text) => new Paragraph({ text })) }],
  });
  return Packer.toBuffer(doc);
}
