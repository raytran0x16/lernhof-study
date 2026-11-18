// A Lernhof course pack (backend/courses/*.course.json: Course → Module → Lesson → Exercise) read
// as a deck: each lesson becomes a topic, its Markdown theory the topic's reading (1.2), multiple
// choice a single question, a one-gap fill_blank a text question. Flashcards and code tasks have
// no answer the app can check, so they are left out and counted in the note. The result still goes
// through the deck schema.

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
      theory?: string;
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
        const official = (l.references ?? []).filter((r) => r.official && /^https:\/\/[^\s<>"']+$/.test(r.url)).map((r) => r.url);
        const lesson = typeof l.theory === 'string' ? lessonOf(l.theory, official) : undefined;
        topics.push({ id: l.id, title: `${m.title} · ${l.title}`, ...(lesson ? { lesson } : {}) });
        const ref = official[0];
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
      schemaVersion: topics.some((t) => (t as { lesson?: unknown }).lesson) ? 2 : 1,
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

// The app shows text only, so Markdown is read, not rendered: each "## heading" becomes a section,
// emphasis and code marks go, bullets become "•". The first paragraph is the summary; each
// section's opening sentence, under its heading, is one core idea.
export function lessonOf(theory: string, sources: string[]) {
  const plain = (t: string) =>
    t
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/(\*\*|__)(.+?)\1/g, '$2')
      .replace(/(\*|_)(\S(?:.*?\S)?)\1/g, '$2')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^[ \t]*[-*+][ \t]+/gm, '• ') // not \s: it would eat the blank line before a list
      .trim();
  // parts[0] is the text before the first heading (empty when the theory starts with one).
  const [before, ...parts] = theory.split(/^#{1,6}\s+/m);
  const intro = plain(before);
  const sections: { heading: string; body: string }[] = [];
  for (const part of parts) {
    const nl = part.indexOf('\n');
    const heading = plain(nl < 0 ? part : part.slice(0, nl));
    const body = plain(nl < 0 ? '' : part.slice(nl + 1));
    if (heading && body) sections.push({ heading: heading.slice(0, 200), body: body.slice(0, 6000) });
  }
  const firstParagraph = (intro || sections[0]?.body || '').split(/\n\s*\n/)[0].trim();
  if (!firstParagraph) return undefined;
  const firstSentence = (t: string) => (t.split(/\n\s*\n/)[0].match(/^.+?[.!?](?=\s|$)/s)?.[0] ?? t.split('\n')[0]).trim();
  const keyPoints = sections
    .map((x) => `${x.heading}: ${firstSentence(x.body)}`.slice(0, 600))
    .filter((k) => k.length > 3)
    .slice(0, 20);
  return {
    summary: firstParagraph.slice(0, 2000),
    keyPoints: keyPoints.length ? keyPoints : [firstSentence(firstParagraph).slice(0, 600)],
    ...(sections.length ? { sections: sections.slice(0, 20) } : {}),
    ...(sources.length ? { sources: sources.slice(0, 10) } : {}),
  };
}
