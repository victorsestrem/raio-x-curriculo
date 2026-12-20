import {
  JOB_LIMITS,
  type MatchErrorCode,
  type ResumeSection,
  type TermImportance,
} from '../application/match-resume-to-job';

/** "20 mil": the job text limit in words, read from the use case so the two never drift apart. */
const JOB_LIMIT_TEXT = `${String(JOB_LIMITS.maxCharacters / 1_000)} mil`;

/** Why "Ver meu raio-x" could not show a result, one message per case. */
export const MATCH_ERROR_MESSAGES: Readonly<
  Record<MatchErrorCode | 'no-resume' | 'reading', string>
> = {
  'no-resume':
    'Escolha seu currículo primeiro. Ele é lido aqui mesmo, no seu navegador, e não vai para lugar nenhum.',
  reading: 'Espere a leitura do currículo terminar. Leva só alguns segundos.',
  'job-empty': 'Cole o texto da vaga. Sem ele não temos com o que comparar o seu currículo.',
  'job-too-long':
    `O texto da vaga passa de ${JOB_LIMIT_TEXT} caracteres. Cole só a descrição da vaga: requisitos, tarefas e diferenciais.`,
  'no-terms':
    'Não achamos requisitos conhecidos neste texto. Confira se colou a descrição completa, com requisitos e diferenciais.',
};

export const IMPORTANCE_LABEL: Readonly<Record<TermImportance, string>> = {
  required: 'obrigatório',
  nice: 'diferencial',
};

export const SECTION_LABEL: Readonly<Record<ResumeSection, string>> = {
  basics: 'Dados pessoais',
  work: 'Experiência',
  education: 'Formação',
  skills: 'Habilidades',
  languages: 'Idiomas',
  projects: 'Projetos',
  certificates: 'Certificados',
  other: 'Outros trechos',
};

/** One sentence under the score, in plain words. */
export function scoreMessage(score: number): string {
  if (score === 100) return 'Seu currículo cita tudo o que a vaga pede.';
  if (score >= 75) return 'Aderência alta: falta pouco do que a vaga pede.';
  if (score >= 50) return 'Aderência média: dá para chegar mais perto da vaga.';
  if (score > 0) return 'Aderência baixa: falta boa parte do que a vaga pede.';
  return 'O currículo não cita nada do que a vaga pede.';
}
