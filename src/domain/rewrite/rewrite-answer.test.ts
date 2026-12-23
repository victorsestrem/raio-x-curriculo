import { describe, expect, it } from 'vitest';
import { ANSWER_LIMITS, parseRewriteAnswer } from './rewrite-answer';

describe('parseRewriteAnswer', () => {
  const answer = {
    summary: 'Analista de BI com painéis de vendas.',
    bullets: [{ id: 'w0.0', text: 'Criei painéis de vendas.' }],
    questions: ['Você já usou Tableau?'],
  };

  it('reads plain JSON', () => {
    expect(parseRewriteAnswer(JSON.stringify(answer))).toEqual(answer);
  });

  it('reads JSON a chat wrapped in a code fence and a sentence', () => {
    const pasted = `Claro! Aqui está:\n\`\`\`json\n${JSON.stringify(answer, null, 2)}\n\`\`\`\nBoa sorte!`;
    expect(parseRewriteAnswer(pasted)).toEqual(answer);
  });

  it('fills what is missing with empty values', () => {
    expect(parseRewriteAnswer('{"bullets": []}')).toEqual({
      summary: '',
      bullets: [],
      questions: [],
    });
  });

  it('refuses text that is not a valid answer', () => {
    expect(parseRewriteAnswer('Não consigo ajudar com isso.')).toBeUndefined();
    expect(parseRewriteAnswer('{ "summary": ')).toBeUndefined();
    expect(parseRewriteAnswer('} nada {')).toBeUndefined();
    expect(parseRewriteAnswer('{"bullets": [{"id": 1, "text": "x"}]}')).toBeUndefined();
  });

  it('refuses an answer over the size limits', () => {
    expect(
      parseRewriteAnswer(`{"summary": "${'a'.repeat(ANSWER_LIMITS.maxCharacters)}"}`),
    ).toBeUndefined();
    expect(
      parseRewriteAnswer(
        JSON.stringify({ questions: Array(ANSWER_LIMITS.maxQuestions + 1).fill('?') }),
      ),
    ).toBeUndefined();
  });
});
