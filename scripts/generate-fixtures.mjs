// Generates the fictional resumes in fixtures/ used by the integration and end-to-end tests.
// Every name is a placeholder that is obviously fake (Fulana de Tal, Jane Doe), e-mails use the
// reserved example.com domain, phones are dummy numbers and companies are marked as fictitious.
// There is no CPF or other ID number.
//
//   node scripts/generate-fixtures.mjs
//
// PDFs are printed by Playwright's Chromium from HTML (the same way many people export a resume);
// .docx files are built with the `docx` package. Both are devDependencies. One PDF is exported by
// LibreOffice (`soffice`), as a word processor does it; without it, the committed file is kept.
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, copyFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from '@playwright/test';
import {
  Document,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  Table,
  TableBorders,
  TableCell,
  TableRow,
  WidthType,
} from 'docx';

const outDir = fileURLToPath(new URL('../fixtures/', import.meta.url));

/** A Brazilian resume, written in Portuguese. */
const fulana = {
  name: 'Fulana de Tal',
  label: 'Analista de Dados',
  contact: ['Curitiba, PR', '(11) 90000-0000', 'fulana.de.tal@example.com'],
  links: ['linkedin.com/in/fulana-de-tal-example'],
  headings: {
    summary: 'Resumo',
    work: 'Experiência Profissional',
    education: 'Formação',
    skills: 'Habilidades',
    languages: 'Idiomas',
  },
  summary: 'Analista de dados com 6 anos em varejo e logística, foco em painéis e SQL.',
  work: [
    {
      title: 'Analista de Dados Pleno — Mercado Exemplo (fictícia)',
      dates: 'mar/2021 – atual',
      bullets: [
        'Painéis de vendas no Power BI usados por 30 gerentes de loja',
        'Redução de 18% na ruptura de estoque com alertas semanais em SQL',
      ],
    },
    {
      title: 'Assistente de BI — Transportadora Exemplo (fictícia)',
      dates: '02/2018 a 02/2021',
      bullets: ['Relatórios de entregas em Excel e Looker Studio'],
    },
  ],
  education: [
    {
      title: 'Bacharelado em Estatística — Universidade Estadual Exemplo (fictícia)',
      dates: '2014 – 2017',
    },
  ],
  skills: ['SQL, Power BI, Python, Excel avançado', 'Ferramentas: BigQuery, Looker Studio'],
  languages: ['Inglês — avançado', 'Espanhol — intermediário'],
};

/** An American resume, written in English. */
const jane = {
  name: 'Jane Doe',
  label: 'Senior Software Engineer',
  contact: ['Austin, TX', '(555) 555-0100', 'jane.doe@example.com'],
  links: ['github.com/jane-doe-example'],
  headings: {
    summary: 'Summary',
    work: 'Experience',
    education: 'Education',
    skills: 'Skills',
    languages: 'Languages',
  },
  summary: 'Backend engineer with 8 years in payments, focused on reliability and latency.',
  work: [
    {
      title: 'Senior Software Engineer at Example Corp',
      dates: 'Mar 2021 – Present',
      bullets: [
        'Cut checkout latency by 35% by moving fraud checks off the request path',
        'Led the migration of 12 services to Kubernetes',
      ],
    },
    {
      title: 'Software Engineer at Example Logistics',
      dates: 'Jun 2016 – Feb 2021',
      bullets: ['Built the shipment tracking API used by 300 carriers'],
    },
  ],
  education: [{ title: 'B.S. in Computer Science, University of Example', dates: '2012 – 2016' }],
  skills: ['Languages: Go, TypeScript, Python', 'Infrastructure: AWS, Kubernetes, PostgreSQL'],
  languages: ['English (Native)', 'Spanish (Conversational)'],
};

/** A second Brazilian resume, for the two-column Word file. */
const beltrano = {
  name: 'Beltrano da Silva',
  label: 'Desenvolvedor Front-end',
  contact: ['Recife, PE', '(11) 90000-0000', 'beltrano.silva@example.com'],
  links: ['github.com/beltrano-silva-example'],
  headings: {
    summary: 'Perfil',
    work: 'Experiência',
    education: 'Formação Acadêmica',
    skills: 'Competências',
    languages: 'Idiomas',
  },
  summary: 'Desenvolvedor front-end com 4 anos em React e acessibilidade.',
  work: [
    {
      title: 'Desenvolvedor Front-end — Agência Exemplo (fictícia)',
      dates: '05/2022 – atual',
      bullets: ['Site de 40 páginas com nota 98 de acessibilidade no Lighthouse'],
    },
    {
      title: 'Estagiário de Desenvolvimento — Cooperativa Exemplo (fictícia)',
      dates: '01/2021 a 04/2022',
      bullets: ['Componentes React para o portal do cooperado'],
    },
  ],
  education: [
    {
      title: 'Tecnólogo em Análise e Desenvolvimento de Sistemas — Faculdade Exemplo (fictícia)',
      dates: '2019 – 2021',
    },
  ],
  skills: ['React, TypeScript, CSS, Acessibilidade', 'Testes: Vitest, Playwright'],
  languages: ['Inglês — intermediário'],
};

// ---------- HTML → PDF ----------

const escape = (text) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const css = `
  body { font: 11pt/1.4 Arial, Helvetica, sans-serif; color: #111; margin: 0; }
  h1 { font-size: 20pt; margin: 0; } h2 { font-size: 12pt; text-transform: uppercase; margin: 16px 0 6px; }
  p { margin: 2px 0; } ul { margin: 2px 0 8px; padding-left: 0; list-style: none; }
  .label { font-size: 13pt; } .entry { font-weight: bold; margin-top: 8px; }
  .cols { display: grid; grid-template-columns: 1.6fr 1fr; gap: 32px; }`;

function sections(person) {
  const h = person.headings;
  const entry = (item) =>
    `<p class="entry">${escape(item.title)}</p><p>${escape(item.dates)}</p>` +
    (item.bullets ? `<ul>${item.bullets.map((b) => `<li>• ${escape(b)}</li>`).join('')}</ul>` : '');
  return {
    summary: `<h2>${h.summary}</h2><p>${escape(person.summary)}</p>`,
    work: `<h2>${h.work}</h2>${person.work.map(entry).join('')}`,
    education: `<h2>${h.education}</h2>${person.education.map(entry).join('')}`,
    skills: `<h2>${h.skills}</h2>${person.skills.map((s) => `<p>${escape(s)}</p>`).join('')}`,
    languages: `<h2>${h.languages}</h2>${person.languages.map((l) => `<p>${escape(l)}</p>`).join('')}`,
  };
}

function header(person) {
  return (
    `<h1>${escape(person.name)}</h1><p class="label">${escape(person.label)}</p>` +
    `<p>${person.contact.map(escape).join(' | ')}</p><p>${person.links.map(escape).join(' | ')}</p>`
  );
}

function oneColumnHtml(person) {
  const s = sections(person);
  return `<html><head><style>${css}</style></head><body>${header(person)}${s.summary}${s.work}${s.education}${s.skills}${s.languages}</body></html>`;
}

function twoColumnHtml(person) {
  const s = sections(person);
  return (
    `<html><head><style>${css}</style></head><body>${header(person)}` +
    `<div class="cols"><div>${s.summary}${s.work}</div><div>${s.education}${s.skills}${s.languages}</div></div></body></html>`
  );
}

/**
 * One column with the dates at the right margin, on the line of the job title: the layout that must
 * not be taken for two columns. The certificates put seven of those dates one under the other.
 */
function rightDatesHtml(person) {
  const row = (title, dates) =>
    `<p class="entry row"><span>${escape(title)}</span><span>${escape(dates)}</span></p>`;
  const entry = (item) =>
    row(item.title, item.dates) +
    `<ul>${(item.bullets ?? []).map((b) => `<li>• ${escape(b)}</li>`).join('')}</ul>`;
  const h = person.headings;
  const s = sections(person);
  const certificates = [2024, 2023, 2022, 2021, 2020, 2019, 2018]
    .map((year, index) => row(`Example Certificate ${index + 1}`, `Mar ${year}`))
    .join('');
  return (
    `<html><head><style>${css} .row { display: flex; justify-content: space-between; margin-top: 2px; }</style></head>` +
    `<body>${header(person)}${s.summary}<h2>${h.work}</h2>${person.work.map(entry).join('')}` +
    `<h2>${h.education}</h2>${person.education.map(entry).join('')}` +
    `<h2>Certifications</h2>${certificates}${s.skills}${s.languages}</body></html>`
  );
}

async function launch() {
  try {
    return await chromium.launch();
  } catch {
    // No Playwright Chromium downloaded: use the installed Chrome, still headless.
    return chromium.launch({ channel: 'chrome' });
  }
}

async function writePdfs() {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    const pdf = async (html, file) => {
      await page.setContent(html, { waitUntil: 'load' });
      const bytes = await page.pdf({
        format: 'A4',
        margin: { top: '18mm', bottom: '18mm', left: '16mm', right: '16mm' },
      });
      await writeFile(`${outDir}${file}`, bytes);
    };

    await pdf(oneColumnHtml(fulana), 'br-one-column.pdf');
    await pdf(twoColumnHtml(jane), 'us-two-column.pdf');
    await pdf(rightDatesHtml(jane), 'us-right-dates.pdf');

    // Image-only: a screenshot of the resume placed in a PDF, like a scan. There is no text layer.
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.setContent(
      oneColumnHtml(jane).replace('</style>', 'body { padding: 48px; }</style>'),
    );
    const image = (await page.screenshot({ fullPage: true })).toString('base64');
    await pdf(
      `<html><body style="margin:0"><img alt="" style="width:100%" src="data:image/png;base64,${image}"></body></html>`,
      'us-image-only.pdf',
    );
  } finally {
    await browser.close();
  }
}

// ---------- docx ----------

function docxBlocks(person) {
  const h = person.headings;
  const heading = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_2 });
  const entry = (item) => [
    new Paragraph({ text: item.title }),
    new Paragraph({ text: item.dates }),
    ...(item.bullets ?? []).map((text) => new Paragraph({ text, bullet: { level: 0 } })),
  ];
  return {
    header: [
      new Paragraph({ text: person.name, heading: HeadingLevel.HEADING_1 }),
      new Paragraph({ text: person.label }),
      new Paragraph({ text: person.contact.join(' | ') }),
      new Paragraph({ text: person.links.join(' | ') }),
    ],
    summary: [heading(h.summary), new Paragraph({ text: person.summary })],
    work: [heading(h.work), ...person.work.flatMap(entry)],
    education: [heading(h.education), ...person.education.flatMap(entry)],
    skills: [heading(h.skills), ...person.skills.map((text) => new Paragraph({ text }))],
    languages: [heading(h.languages), ...person.languages.map((text) => new Paragraph({ text }))],
  };
}

async function docx(children, file) {
  const doc = new Document({ creator: 'raio-x-curriculo fixtures', sections: [{ children }] });
  await writeFile(`${outDir}${file}`, await Packer.toBuffer(doc));
}

async function writeDocx() {
  for (const [person, file] of [
    [fulana, 'br-one-column.docx'],
    [jane, 'us-one-column.docx'],
  ]) {
    const b = docxBlocks(person);
    await docx(
      [...b.header, ...b.summary, ...b.work, ...b.education, ...b.skills, ...b.languages],
      file,
    );
  }

  // Two columns made with a borderless table, the way Word templates usually do it.
  const b = docxBlocks(beltrano);
  const cell = (children, size) =>
    new TableCell({ children, width: { size, type: WidthType.PERCENTAGE } });
  const columns = new Table({
    borders: TableBorders.NONE,
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          cell([...b.summary, ...b.work], 62),
          cell([...b.education, ...b.skills, ...b.languages], 38),
        ],
      }),
    ],
  });
  await docx([...b.header, columns], 'br-two-column.docx');
}

/**
 * One column of wrapped list items in 9 pt, exported by a word processor. It draws each "•" on its
 * own, well before the text: the markers must not be taken for a column.
 */
async function writeBulletListPdf() {
  const text = (value) => new Paragraph({ text: value });
  const bullet = (value) =>
    new Paragraph({ text: value, numbering: { reference: 'bullets', level: 0 } });
  const endings = ['in Austin', 'in six regions', 'with the finance team', 'every single week'];
  const bullets = Array.from({ length: 9 }, (_, index) =>
    bullet(
      'Cut the time of the monthly report by half for all of the stores and all of the offices ' +
        `of the company, working ${endings[index % endings.length]}`,
    ),
  );
  const doc = new Document({
    creator: 'raio-x-curriculo fixtures',
    styles: { default: { document: { run: { font: 'Arial', size: 18 } } } },
    numbering: {
      config: [
        {
          reference: 'bullets',
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: '•',
              style: { paragraph: { indent: { left: 720, hanging: 360 } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        children: [
          text(jane.name),
          text(jane.label),
          text(jane.contact.join(' | ')),
          text(jane.headings.work),
          text(jane.work[0].title),
          text(jane.work[0].dates),
          ...bullets,
        ],
      },
    ],
  });

  const folder = await mkdtemp(join(tmpdir(), 'fixtures-'));
  try {
    await writeFile(join(folder, 'us-bullet-list.docx'), await Packer.toBuffer(doc));
    const profile = `-env:UserInstallation=file://${join(folder, 'profile')}`;
    await promisify(execFile)('soffice', [
      ...[profile, '--headless', '--convert-to', 'pdf', '--outdir', folder],
      join(folder, 'us-bullet-list.docx'),
    ]);
    await copyFile(join(folder, 'us-bullet-list.pdf'), `${outDir}us-bullet-list.pdf`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    console.warn('generate-fixtures: no LibreOffice (soffice), us-bullet-list.pdf was not rebuilt');
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

await mkdir(outDir, { recursive: true });
await writePdfs();
await writeDocx();
await writeBulletListPdf();
console.log(`generate-fixtures: fictional resumes written to ${outDir}`);
