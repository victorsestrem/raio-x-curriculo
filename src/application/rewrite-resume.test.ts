import { describe, expect, it } from 'vitest';
import { resumeSchema, type ParsedResume } from '../domain/resume/resume';
import { textToResume } from '../domain/resume/text-to-resume';
import {
  LlmError,
  type LlmConnector,
  type LlmProvider,
  type LlmRequest,
} from './ports/llm-provider';
import {
  acceptSuggestions,
  createConnectAi,
  prepareRewrite,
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
    const { request, copyText } = prepareRewrite(parsed, JOB, 'BR');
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
    const { request, copyText } = prepareRewrite(parsed, JOB, 'US');
    expect(request.schema.schema).toMatchObject({ additionalProperties: false });
    expect(copyText.startsWith(request.system)).toBe(true);
    expect(copyText).toContain('"format": "US"');
  });
});

describe('prepareRewrite, with every leak the audit found', () => {
  /** A header the reader could not place, and contact details in every field that is sent. */
  const leaky: ParsedResume = {
    resume: resumeSchema.parse({
      basics: {
        label: 'Ana Souza | Analista de BI | Curitiba, PR',
        summary:
          'Analista de BI. Rua das Flores, 120. 123 Main St, Austin. Curitiba/PR, São Paulo - SP.',
      },
      work: [
        {
          position: 'Analista de BI',
          name: 'Mercado Exemplo (fictícia)',
          highlights: [
            'Fale comigo: +351 912 345 678, Tel: 3333-4444, ana [at] mail.com',
            'Portfólio: linktr.ee/anasouza, bit.ly/3xYzAbc, ana.ai e in/ana-souza',
          ],
        },
      ],
      education: [{ degree: 'Estatística', institution: 'LinkedIn: ana-souza' }],
      skills: [{ name: 'Redes', keywords: ['github: ana-souza', '@ana_dev'] }],
    }),
    unclassified: [{ lines: ['Ana Souza - Analista de BI', 'Currículo Vitae – Ana Souza'] }],
  };
  const LEAKS = [
    'Souza',
    'Flores',
    'Main St',
    'Austin',
    'Curitiba',
    'São Paulo',
    '351',
    '912',
    '3333',
    'linktr',
    'bit.ly',
    'ana.ai',
    'in/ana',
    'ana-souza',
    'ana_dev',
    'mail.com',
    '[at]',
  ];

  it('sends none of them, in the request or in the text to paste', () => {
    const { request, copyText } = prepareRewrite(
      leaky,
      `${JOB} Envie para ana [at] mail.com`,
      'BR',
      'Ana Souza',
    );
    for (const sent of [request.system, request.user, copyText]) {
      for (const leak of LEAKS) expect(sent).not.toContain(leak);
    }
    expect(request.user).toContain('Analista de BI');
  });
});

describe('prepareRewrite, when the reader found no name', () => {
  const read = (header: string) =>
    textToResume([
      header,
      'dados.analista@example.com',
      '',
      'Resumo',
      'Ana Souza é Analista de BI com foco em Dados.',
      '',
      'Experiência',
      'Analista de BI - Mercado Exemplo',
      '03/2021 - atual',
      '- Painéis de Dados para a equipe da Ana Souza',
    ]);

  it.each([
    'Ana Souza - Analista de BI',
    'Ana Souza | Analista de BI | Curitiba, PR',
    'Currículo Vitae – Ana Souza',
  ])('sends neither the confirmed name nor the e-mail, and keeps the job words (%s)', (header) => {
    const { request, copyText } = prepareRewrite(read(header), JOB, 'BR', ' Ana Souza ');
    for (const sent of [request.system, request.user, copyText]) {
      expect(sent).not.toMatch(/(?<!\p{L})Ana(?!\p{L})|Souza|dados\.analista/u);
    }
    for (const sent of [request.user, copyText]) {
      expect(sent).toContain('Analista de BI com foco em Dados');
    }
  });

  it.each([undefined, '', '   ', 'de'])(
    'prepares nothing without a confirmed name (%j)',
    (name) => {
      expect(() => prepareRewrite(read('Ana Souza - Analista de BI'), JOB, 'BR', name)).toThrow();
    },
  );
});

describe('readRewriteAnswer', () => {
  const prompt = prepareRewrite(parsed, JOB, 'BR');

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
      },
      {
        id: 'w0.0',
        kind: 'bullet',
        where: 'Analista de BI · Mercado Exemplo (fictícia) · 03/2021 – atual',
        before: 'Fiz relatórios de vendas no Power BI',
        after: 'Criei relatórios de vendas no Power BI que cortaram 40% do tempo',
        invented: [{ kind: 'number', text: '40%' }],
      },
    ]);
    expect(outcome.rewrite.questions).toEqual(['Você já usou Tableau ou SQL no trabalho?']);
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
    const outcome = readRewriteAnswer(prepareRewrite(parsed, JOB, 'BR'), ANSWER);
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
    const prompt = prepareRewrite(parsed, JOB, 'BR');
    const outcome = await connected.rewrite(prompt);
    expect(outcome.ok).toBe(true);
    expect(provider.sent).toEqual([prompt.request]);
  });

  it('answers with the error code, never an exception', async () => {
    const limited = await createConnectAi(connector(fakeProvider(new LlmError('rate-limited'))))();
    if (!limited.ok) throw new Error(limited.error);
    expect(await limited.rewrite(prepareRewrite(parsed, JOB, 'BR'))).toEqual({
      ok: false,
      error: 'rate-limited',
    });

    const unexpected: unknown[] = [];
    const broken = await createConnectAi(connector(fakeProvider(new TypeError('boom'))), (error) =>
      unexpected.push(error),
    )();
    if (!broken.ok) throw new Error(broken.error);
    expect(await broken.rewrite(prepareRewrite(parsed, JOB, 'BR'))).toEqual({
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
