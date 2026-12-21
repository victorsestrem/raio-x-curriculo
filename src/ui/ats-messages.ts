import type { AtsReport, Finding, FindingCode } from '../application/check-ats-readability';
import { count } from './resume-messages';

/** The name of each check on the card. */
export const CHECK_TITLE: Readonly<Record<Finding['check'], string>> = {
  images: 'Texto em imagem',
  columns: 'Duas colunas',
  tables: 'Tabelas',
  contact: 'Contato',
  sections: 'Títulos das seções',
  dates: 'Datas',
  pages: 'Número de páginas',
  'text-volume': 'Quantidade de texto',
};

export const STATUS_LABEL: Readonly<Record<Finding['status'], string>> = {
  problem: 'Problema',
  warning: 'Atenção',
  ok: 'Ok',
  'not-applicable': 'Não se aplica',
};

interface FindingText {
  /** What was found, in one sentence. */
  readonly found: string | ((n: number) => string);
  /** How to fix it, in one sentence. Only for what needs fixing. */
  readonly fix?: string;
}

const pages = (n: number) => count(n, 'página', 'páginas');

const FINDING_TEXT: Readonly<Record<FindingCode, FindingText>> = {
  'image-only-file': {
    found: 'O arquivo é uma imagem: não tem texto para copiar, e o robô pode não ler nada.',
    fix: 'Abra o original no Word ou no Google Docs e use “Salvar como PDF”; não escaneie nem fotografe.',
  },
  'image-page': {
    found: (n) => `${pages(n)} só com imagem: o que está ali pode não ser lido.`,
    fix: 'Digite esse conteúdo como texto no documento e salve em PDF de novo.',
  },
  'sparse-image-page': {
    found: (n) => `${pages(n)} com imagem e quase nenhum texto.`,
    fix: 'Se houver algo escrito na imagem, passe para texto; se for só um enfeite, tire.',
  },
  'textless-page': {
    found: (n) => `${pages(n)} sem texto que dê para ler.`,
    fix: 'Se a página estiver em branco, apague; se tiver letras, refaça com texto digitado.',
  },
  'has-image': {
    found: (n) =>
      `Há imagem no arquivo (${String(n)}). O que estiver escrito nela pode não ser lido.`,
    fix: 'Se for foto ou enfeite, tire; se tiver algo escrito, passe para texto.',
  },
  'no-image': { found: 'Não achamos imagem no arquivo.' },
  'images-not-measured': { found: 'O arquivo é pesado e não deu tempo de procurar imagens.' },

  'two-column-pages': {
    found: (n) => `${pages(n)} com duas colunas: o robô pode misturar um lado com o outro.`,
    fix: 'Passe tudo para uma coluna só, uma seção embaixo da outra.',
  },
  'column-table': {
    found: 'Duas colunas montadas com tabela: o robô pode misturar um lado com o outro.',
    fix: 'Tire a tabela e ponha uma seção embaixo da outra, em uma coluna só.',
  },
  'one-column': { found: 'Não achamos duas colunas.' },
  'columns-not-visible': {
    found: 'No Word, só vemos colunas feitas com tabela. Para conferir as outras, envie em PDF.',
  },
  'columns-not-measured': { found: 'Há texto demais em uma página para procurar colunas.' },

  'has-table': {
    found: (n) => `${count(n, 'tabela', 'tabelas')} no arquivo: o texto pode sair fora de ordem.`,
    fix: 'Troque a tabela por linhas de texto ou por uma lista simples.',
  },
  'no-table': { found: 'Nenhuma tabela no corpo do texto.' },
  'tables-not-visible': {
    found: 'Em PDF não dá para saber o que é tabela. Para conferir, envie em Word.',
  },

  'no-contact': {
    found: 'Não achamos e-mail nem telefone no texto.',
    fix: 'Escreva os dois no topo da página, como texto, e não no cabeçalho do Word.',
  },
  'no-email': {
    found: 'Achamos o telefone, mas não o e-mail.',
    fix: 'Escreva o e-mail no topo da página, como texto, e não no cabeçalho do Word.',
  },
  'no-phone': {
    found: 'Achamos o e-mail, mas não um telefone com DDD.',
    fix: 'Escreva o telefone com DDD no topo da página, e não no cabeçalho do Word.',
  },
  'contact-found': { found: 'E-mail e telefone aparecem como texto.' },

  'no-sections': {
    found: 'Não achamos títulos de seção conhecidos.',
    fix: 'Use títulos comuns, cada um na sua linha: Experiência, Formação, Habilidades.',
  },
  'no-core-section': {
    found: 'Não achamos uma seção de Experiência nem de Formação.',
    fix: 'Dê a essas partes os títulos Experiência e Formação, cada um na sua linha.',
  },
  'unknown-headings': {
    found: 'Há títulos que o robô pode não reconhecer.',
    fix: 'Se forem títulos de seção, troque por nomes comuns, como Experiência ou Habilidades.',
  },
  'sections-found': {
    found: (n) => `${count(n, 'seção', 'seções')} com título conhecido.`,
  },

  'no-dates': {
    found: 'Não achamos datas na experiência nem na formação.',
    fix: 'Ponha mês e ano ao lado de cada cargo, como 03/2021 a 08/2024.',
  },
  'short-year': {
    found: 'Há datas com o ano em dois números, que podem ser confundidas com dia e mês.',
    fix: 'Escreva o ano inteiro, como 03/2021.',
  },
  'mixed-dates': {
    found: 'As datas estão escritas de jeitos diferentes.',
    fix: 'Escolha um jeito só, como 03/2021, e use em todas.',
  },
  'year-only': {
    found: 'Há emprego só com o ano, sem o mês.',
    fix: 'Ponha mês e ano, como 03/2021 a 08/2024.',
  },
  'dates-consistent': { found: 'As datas que achamos seguem o mesmo jeito de escrever.' },
  'no-dated-section': {
    found: 'Sem uma seção de Experiência ou Formação, não há datas para conferir.',
  },

  'many-pages': {
    found: (n) => `${pages(n)}. O costume é 1 ou 2.`,
    fix: 'Corte o que não ajuda nesta vaga, começando pelos empregos mais antigos.',
  },
  'pages-ok': { found: (n) => `${pages(n)}, dentro do costume.` },
  'pages-not-visible': {
    found: 'O arquivo do Word não diz quantas páginas tem. Para conferir, envie em PDF.',
  },

  'little-text': {
    found: (n) =>
      `Só ${count(n, 'palavra', 'palavras')} lidas: parte do currículo pode ter ficado de fora.`,
    fix: 'Confira se tudo está como texto; se estiver, conte melhor o que você fez em cada lugar.',
  },
  'much-text': {
    found: (n) => `${n.toLocaleString('pt-BR')} palavras: mais do que cabe em duas páginas.`,
    fix: 'Encurte: deixe em cada cargo só o que mais tem a ver com a vaga.',
  },
  'text-ok': { found: (n) => `${n.toLocaleString('pt-BR')} palavras, um tamanho comum.` },
  'no-text': { found: 'Sem texto no arquivo, não dá para conferir.' },
};

export function foundMessage({ code, count: n }: Finding): string {
  const { found } = FINDING_TEXT[code];
  return typeof found === 'string' ? found : found(n ?? 0);
}

export function fixMessage({ code }: Finding): string | undefined {
  return FINDING_TEXT[code].fix;
}

/** The sentence that opens the card. */
export function atsLead({ toFix }: AtsReport): string {
  if (toFix.some(({ code }) => code === 'image-only-file')) {
    return 'O robô pode não ler nada deste arquivo.';
  }
  if (toFix.length === 0) return 'Não achamos nada que costume atrapalhar a leitura.';
  return toFix.length === 1
    ? '1 ponto pode ser lido errado.'
    : `${String(toFix.length)} pontos podem ser lidos errado.`;
}

/** Said right under the file picker, because on a phone the card is a scroll away. */
export function atsNote({ toFix }: AtsReport): string {
  if (toFix.length === 0) return 'Não achamos nada a consertar para o robô de RH.';
  return toFix.length === 1
    ? 'O robô de RH pode ler errado 1 ponto: veja no cartão abaixo.'
    : `O robô de RH pode ler errado ${String(toFix.length)} pontos: veja no cartão abaixo.`;
}
