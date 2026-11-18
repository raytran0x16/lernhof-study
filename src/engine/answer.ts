import type { Question } from '../deck/schema';

// One answer, whatever the question's type: a choice's index, several indexes, or typed text.
export type Answer = number | number[] | string;

// As the @GenDeck skill promises: only whitespace is normalised (and case when caseSensitive is
// not true); punctuation is kept, so every other right spelling must be listed in `accept`.
export const normalise = (s: string, caseSensitive: boolean) => {
  const t = s.trim().replace(/\s+/g, ' ');
  return caseSensitive ? t : t.toLocaleLowerCase();
};

export function isRight(q: Question, a: Answer | undefined): boolean {
  if (a === undefined) return false;
  switch (q.type) {
    case 'single':
      return a === q.answer;
    case 'multi': {
      if (!Array.isArray(a) || a.length !== q.answer.length) return false;
      const want = new Set(q.answer);
      return a.every((x) => want.has(x));
    }
    case 'text': {
      if (typeof a !== 'string') return false;
      const cs = q.caseSensitive === true;
      const given = normalise(a, cs);
      return given !== '' && q.accept.some((x) => normalise(x, cs) === given);
    }
  }
}

// Whether an answer is complete enough to check (a multi needs one tick, a text one letter).
export function isAnswered(a: Answer | undefined): boolean {
  if (a === undefined) return false;
  if (Array.isArray(a)) return a.length > 0;
  if (typeof a === 'string') return a.trim() !== '';
  return true;
}
