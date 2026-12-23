import { describe, expect, it } from 'vitest';
import { resumeSchema, type ParsedResume } from '../domain/resume/resume';
import {
  LlmError,
  type LlmConnector,
  type LlmProvider,
  type LlmRequest,
} from './ports/llm-provider';
import {
  acceptSuggestions,
  createConnectAi,
  editPreview,
  prepareRewrite,
  previewRewrite,
  readRewriteAnswer,
} from './rewrite-resume';

const parsed: ParsedResume = {
  resume: resumeSchema.parse({
    basics: {
      name: 'Fulana de Tal',
      email: 'fulana.de.tal@example.com',
      phone: '(11) 90000-0000',
      profiles: [{ network: 'LinkedIn', url: 'https://linkedin.com/in/fulana-de-tal-example' }],
      location: { city: 'Curitiba', region: 'PR' },
    },
    work: [
      {
        position: 'Analista de BI',
        name: 'Mercado Exemplo (fictícia)',
        startDate: '2021-03',
        highlights: ['Fiz relatórios de vendas no Power BI', 'Cuidei do estoque em planilhas'],
      },
    ],
  }),
  unclassified: [{ lines: ['CPF 123.456.789-09 · fulana.de.tal@example.com'] }],
};
const JOB = 'Requisitos: Power BI, SQL e Tableau.';

/** The prompt for the preview as it is, or with the person's edits. */
const promptFor = (format: 'BR' | 'US' = 'BR', edits = new Map<string, string>()) =>
  prepareRewrite(parsed, editPreview(previewRewrite(parsed, JOB, 'Fulana de Tal'), edits), format);

/** Answers with what it is given, and keeps what it was sent. */
function fakeProvider(answer: string | Error): LlmProvider & { readonly sent: LlmRequest[] } {
  const sent: LlmRequest[] = [];
  return {
    name: 'Falso',
    sent,
    complete: (request) => {
      sent.push(request);
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    },
  };
}
const connector = (provider: LlmProvider): LlmConnector => ({
  name: provider.name,
  connect: () => Promise.resolve(provider),
});

const ANSWER = JSON.stringify({
  summary: 'Analista de BI com relatórios de vendas no Power BI.',
  bullets: [
    { id: 'w0.0', text: 'Criei relatórios de vendas no Power BI que cortaram 40% do tempo' },
    { id: 'w0.1', text: 'Cuidei do estoque em planilhas' },
    { id: 'w9.9', text: 'Uma frase para um item que não existe' },
  ],
  questions: ['Você já usou Tableau ou SQL no trabalho?'],
});

describe('prepareRewrite', () => {
  it('sends no contact or personal data of the resume to the AI', () => {
    const { request, copyText } = promptFor();
    for (const sent of [request.system, request.user, copyText]) {
      for (const piece of [
        'Fulana',
        'Tal',
        'example.com',
        '90000',
        'linkedin',
        'Curitiba',
        '123.456',
      ]) {
        expect(sent).not.toContain(piece);
      }
    }
    expect(request.user).toContain('Fiz relatórios de vendas no Power BI');
    expect(request.user).toContain(JOB);
  });

  it('asks for JSON in a strict schema, and the pasted prompt has the same rules', () => {
    const { request, copyText } = promptFor('US');
    expect(request.schema.schema).toMatchObject({ additionalProperties: false });
    expect(copyText.startsWith(request.system)).toBe(true);
    expect(copyText).toContain('"format": "US"');
  });
});

describe('what the screen shows is what goes', () => {
  const preview = previewRewrite(
    parsed,
    `${JOB} Envie para rh@loja.example, (41) 3333-4444`,
    'Fulana de Tal',
  );

  it.each([
    ['as read', new Map<string, string>()],
    [
      'after edits',
      new Map([
        ['w0.0', 'Relatórios de vendas no Power BI para 12 lojas'],
        ['w0.1', ''],
      ]),
    ],
  ])('sends and copies exactly the preview, %s', (_, edits) => {
    const shown = editPreview(preview, edits);
    const { request, copyText } = prepareRewrite(parsed, shown, 'BR');
    expect(JSON.parse(request.user)).toEqual({
      format: 'BR',
      job: shown.job,
      resume: shown.source,
    });
    expect(copyText).toContain(request.user);
  });

  it('sends the edited text, never the old one, and drops an emptied bullet', () => {
    const { request } = promptFor(
      'BR',
      new Map([
        ['w0.0', 'Relatórios no Power BI'],
        ['w0.1', ''],
      ]),
    );
    expect(request.user).toContain('Relatórios no Power BI');
    expect(request.user).not.toContain('Fiz relatórios');
    expect(request.user).not.toContain('planilhas');
  });

  it('takes the job’s e-mail and phone out and says so', () => {
    expect(preview.job).toBe('Requisitos: Power BI, SQL e Tableau. Envie para');
    expect(preview.removed).toMatchObject({ names: [], emails: 1, phones: 1 });
  });
});

describe('readRewriteAnswer', () => {
  const prompt = promptFor();

  it('turns the answer into suggestions, marking what the resume does not have', () => {
    const outcome = readRewriteAnswer(prompt, ANSWER);
    if (!outcome.ok) throw new Error(outcome.error);
    expect(outcome.rewrite.suggestions).toEqual([
      {
        id: 'summary',
        kind: 'summary',
        before: '',
        after: 'Analista de BI com relatórios de vendas no Power BI.',
        invented: [],
        lost: [],
      },
      {
        id: 'w0.0',
        kind: 'bullet',
        where: 'Analista de BI · Mercado Exemplo (fictícia) · 03/2021 – atual',
        before: 'Fiz relatórios de vendas no Power BI',
        after: 'Criei relatórios de vendas no Power BI que cortaram 40% do tempo',
        invented: [{ kind: 'number', text: '40%' }],
        lost: [],
      },
    ]);
    expect(outcome.rewrite.questions).toEqual(['Você já usou Tableau ou SQL no trabalho?']);
  });

  it('ties a sentence to its bullet when the bullet was edited, and skips an emptied one', () => {
    const edited = promptFor(
      'BR',
      new Map([
        ['w0.0', 'Relatórios no Power BI'],
        ['w0.1', ''],
      ]),
    );
    const outcome = readRewriteAnswer(edited, ANSWER);
    if (!outcome.ok) throw new Error(outcome.error);
    const bullets = outcome.rewrite.suggestions.filter((item) => item.kind === 'bullet');
    expect(bullets.map(({ id, before }) => [id, before])).toEqual([
      ['w0.0', 'Fiz relatórios de vendas no Power BI'],
    ]);
  });

  it('suggests nothing when the answer repeats the sentence as it was sent, edited or not', () => {
    const edited = promptFor('BR', new Map([['w0.0', 'Relatórios no Power BI']]));
    const echo = JSON.stringify({
      summary: '',
      bullets: [
        { id: 'w0.0', text: 'Relatórios no Power BI' },
        { id: 'w0.1', text: 'Cuidei do estoque em planilhas' },
      ],
      questions: [],
    });
    const outcome = readRewriteAnswer(edited, echo);
    expect(outcome.ok && outcome.rewrite.suggestions).toEqual([]);
  });

  it('says which numbers and names of the original a new sentence dropped', () => {
    const answer = JSON.stringify({
      summary: '',
      bullets: [{ id: 'w0.0', text: 'Fiz relatórios de vendas' }],
      questions: [],
    });
    const outcome = readRewriteAnswer(promptFor(), answer);
    if (!outcome.ok) throw new Error(outcome.error);
    expect(outcome.rewrite.suggestions[0]?.lost).toEqual([{ kind: 'name', text: 'Power BI' }]);
  });

  it('refuses an answer that is not the JSON asked for', () => {
    expect(readRewriteAnswer(prompt, 'Desculpe, não posso.')).toEqual({
      ok: false,
      error: 'bad-answer',
    });
  });
});

describe('acceptSuggestions', () => {
  it('writes only the accepted sentences into the resume', () => {
    const outcome = readRewriteAnswer(promptFor(), ANSWER);
    if (!outcome.ok) throw new Error(outcome.error);
    const [summary] = outcome.rewrite.suggestions;
    const edited = acceptSuggestions(parsed, summary ? [summary] : []);
    expect(edited.resume.basics.summary).toBe(
      'Analista de BI com relatórios de vendas no Power BI.',
    );
    expect(edited.resume.work[0]?.highlights[0]).toBe('Fiz relatórios de vendas no Power BI');
    expect(edited.resume.basics.email).toBe('fulana.de.tal@example.com');
  });
});

describe('createConnectAi', () => {
  it('connects, sends the prepared request and reads the answer', async () => {
    const provider = fakeProvider(`\`\`\`json\n${ANSWER}\n\`\`\``);
    const connected = await createConnectAi(connector(provider))();
    if (!connected.ok) throw new Error(connected.error);
    expect(connected.name).toBe('Falso');
    const prompt = promptFor();
    const outcome = await connected.rewrite(prompt);
    expect(outcome.ok).toBe(true);
    expect(provider.sent).toEqual([prompt.request]);
  });

  it('answers with the error code, never an exception', async () => {
    const limited = await createConnectAi(connector(fakeProvider(new LlmError('rate-limited'))))();
    if (!limited.ok) throw new Error(limited.error);
    expect(await limited.rewrite(promptFor())).toEqual({
      ok: false,
      error: 'rate-limited',
    });

    const unexpected: unknown[] = [];
    const broken = await createConnectAi(connector(fakeProvider(new TypeError('boom'))), (error) =>
      unexpected.push(error),
    )();
    if (!broken.ok) throw new Error(broken.error);
    expect(await broken.rewrite(promptFor())).toEqual({
      ok: false,
      error: 'unavailable',
    });
    expect(unexpected).toHaveLength(1);

    const refused = createConnectAi({
      name: 'Falso',
      connect: () => Promise.reject(new LlmError('cancelled')),
    });
    expect(await refused()).toEqual({ ok: false, error: 'cancelled' });
  });
});
