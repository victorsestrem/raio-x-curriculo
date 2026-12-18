// Generates the fictional resumes in fixtures/ used by the integration and end-to-end tests.
// Every name, company, school, phone and e-mail is invented; there is no CPF or other ID number.
//
//   node scripts/generate-fixtures.mjs
//
// PDFs are printed by Playwright's Chromium from HTML (the same way many people export a resume);
// .docx files are built with the `docx` package. Both are devDependencies.
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import {
  Document,
  HeadingLevel,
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
const camila = {
  name: 'Camila Duarte Rocha',
  label: 'Analista de Dados',
  contact: ['Curitiba, PR', '(41) 98765-4321', 'camila.rocha@exemplo.com.br'],
  links: ['linkedin.com/in/camila-rocha-exemplo'],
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
      title: 'Analista de Dados Pleno — Mercado Araucária',
      dates: 'mar/2021 – atual',
      bullets: [
        'Painéis de vendas no Power BI usados por 30 gerentes de loja',
        'Redução de 18% na ruptura de estoque com alertas semanais em SQL',
      ],
    },
    {
      title: 'Assistente de BI — Transportes Serra Azul',
      dates: '02/2018 a 02/2021',
      bullets: ['Relatórios de entregas em Excel e Looker Studio'],
    },
  ],
  education: [
    {
      title: 'Bacharelado em Estatística — Universidade Estadual do Planalto',
      dates: '2014 – 2017',
    },
  ],
  skills: ['SQL, Power BI, Python, Excel avançado', 'Ferramentas: BigQuery, Looker Studio'],
  languages: ['Inglês — avançado', 'Espanhol — intermediário'],
};

/** An American resume, written in English. */
const jordan = {
  name: 'Jordan Avery',
  label: 'Senior Software Engineer',
  contact: ['Austin, TX', '+1 512-555-0147', 'jordan.avery@example.com'],
  links: ['github.com/jordan-avery-example'],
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
      title: 'Senior Software Engineer at Northwind Payments',
      dates: 'Mar 2021 – Present',
      bullets: [
        'Cut checkout latency by 35% by moving fraud checks off the request path',
        'Led the migration of 12 services to Kubernetes',
      ],
    },
    {
      title: 'Software Engineer at Contoso Freight',
      dates: 'Jun 2016 – Feb 2021',
      bullets: ['Built the shipment tracking API used by 300 carriers'],
    },
  ],
  education: [{ title: 'B.S. in Computer Science, University of Lakeshore', dates: '2012 – 2016' }],
  skills: ['Languages: Go, TypeScript, Python', 'Infrastructure: AWS, Kubernetes, PostgreSQL'],
  languages: ['English (Native)', 'Spanish (Conversational)'],
};

/** A second Brazilian resume, for the two-column Word file. */
const rafael = {
  name: 'Rafael Moreira Lins',
  label: 'Desenvolvedor Front-end',
  contact: ['Recife, PE', '(81) 99123-4567', 'rafael.lins@exemplo.com.br'],
  links: ['github.com/rafael-lins-exemplo'],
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
      title: 'Desenvolvedor Front-end — Agência Maré Digital',
      dates: '05/2022 – atual',
      bullets: ['Site de 40 páginas com nota 98 de acessibilidade no Lighthouse'],
    },
    {
      title: 'Estagiário de Desenvolvimento — Cooperativa Boa Vista',
      dates: '01/2021 a 04/2022',
      bullets: ['Componentes React para o portal do cooperado'],
    },
  ],
  education: [
    {
      title: 'Tecnólogo em Análise e Desenvolvimento de Sistemas — Faculdade do Capibaribe',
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

    await pdf(oneColumnHtml(camila), 'br-one-column.pdf');
    await pdf(twoColumnHtml(jordan), 'us-two-column.pdf');

    // Image-only: a screenshot of the resume placed in a PDF, like a scan. There is no text layer.
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.setContent(
      oneColumnHtml(jordan).replace('</style>', 'body { padding: 48px; }</style>'),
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
    [camila, 'br-one-column.docx'],
    [jordan, 'us-one-column.docx'],
  ]) {
    const b = docxBlocks(person);
    await docx(
      [...b.header, ...b.summary, ...b.work, ...b.education, ...b.skills, ...b.languages],
      file,
    );
  }

  // Two columns made with a borderless table, the way Word templates usually do it.
  const b = docxBlocks(rafael);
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

await mkdir(outDir, { recursive: true });
await writePdfs();
await writeDocx();
console.log(`generate-fixtures: 6 fictional resumes written to ${outDir}`);
