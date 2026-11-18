// A Lernhof course pack (backend/courses/*.course.json: Course → Module → Lesson → Exercise) read
// as a deck: each lesson becomes a topic, multiple choice a single question, a one-gap fill_blank
// a text question. Flashcards and code tasks have no answer the app can check, so they are left
// out and counted in the note. The result still goes through the deck schema.

type Pack = {
  schemaVersion: number;
  id: string;
  version: string;
  title: string;
  language?: string;
  description?: string;
  modules: {
    title: string;
    lessons: {
      id: string;
      title: string;
      references?: { url: string; official?: boolean }[];
      exercises: Record<string, unknown>[];
    }[];
  }[];
};

export const looksLikeCoursePack = (d: unknown): d is Pack =>
  typeof d === 'object' && d !== null && Array.isArray((d as Pack).modules) && !('deck' in d);

export function fromCoursePack(pack: Pack): { ok: true; deck: unknown; note?: string } | { ok: false; problems: string[] } {
  const topics: unknown[] = [];
  const questions: unknown[] = [];
  let skipped = 0;
  try {
    for (const m of pack.modules) {
      for (const l of m.lessons) {
        topics.push({ id: l.id, title: `${m.title} · ${l.title}` });
        const ref = (l.references ?? []).find((r) => r.official && r.url.startsWith('https://'))?.url;
        for (const e of l.exercises) {
          const base = {
            id: e.id,
            topicId: l.id,
            explanation: e.explanation,
            ...(ref ? { source: ref } : {}),
          };
          if (e.type === 'multiple_choice')
            questions.push({ ...base, type: 'single', prompt: e.prompt, choices: e.options, answer: e.answer });
          else if (e.type === 'fill_blank')
            questions.push({ ...base, type: 'text', prompt: e.prompt, accept: e.accepted, caseSensitive: false });
          else skipped++;
        }
      }
    }
  } catch {
    return { ok: false, problems: ['Course pack không đúng cấu trúc (modules → lessons → exercises).'] };
  }
  return {
    ok: true,
    deck: {
      schemaVersion: 1,
      deck: {
        id: pack.id,
        title: pack.title,
        version: pack.version,
        ...(pack.language ? { language: pack.language } : {}),
        ...(pack.description ? { description: pack.description.slice(0, 1000) } : {}),
      },
      topics,
      questions,
    },
    note: skipped ? `Đã bỏ ${skipped} flashcard/code task (app chỉ chấm được câu chọn và câu điền).` : undefined,
  };
}
