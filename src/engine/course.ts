import type { Chapter, Deck, Topic } from '../deck/schema';

// A deck read as a course (v3): chapters in their order, each with its lessons; lessons without a
// chapter (a v1 or v2 deck, or a lesson left loose) come last, in one unnamed group.
export type Group = { chapter: Chapter | null; topics: Topic[] };

export function groupsOf(deck: Deck): Group[] {
  const chapters = deck.chapters ?? [];
  const known = new Set(chapters.map((c) => c.id));
  const groups: Group[] = chapters.map((c) => ({ chapter: c, topics: deck.topics.filter((t) => t.chapterId === c.id) }));
  const loose = deck.topics.filter((t) => !t.chapterId || !known.has(t.chapterId));
  if (loose.length) groups.push({ chapter: null, topics: loose });
  return groups.filter((g) => g.topics.length);
}

export const courseOrder = (deck: Deck): Topic[] => groupsOf(deck).flatMap((g) => g.topics);

// Where a lesson sits: its chapter, and its number inside the chapter (or the course).
export function placeOf(deck: Deck, topicId: string): { chapter: Chapter | null; index: number; count: number } {
  for (const g of groupsOf(deck)) {
    const i = g.topics.findIndex((t) => t.id === topicId);
    if (i >= 0) return { chapter: g.chapter, index: i + 1, count: g.topics.length };
  }
  return { chapter: null, index: 0, count: deck.topics.length };
}

// The lesson after this one that has something to learn (planned lessons are skipped).
export function nextLesson(deck: Deck, topicId: string): Topic | undefined {
  const order = courseOrder(deck);
  return order.slice(order.findIndex((t) => t.id === topicId) + 1).find((t) => t.lesson || t.visual);
}

// Where a lesson opens: in steps when it has them, else its reading (or its planned notice).
export const lessonPath = (deckId: string, t: Topic) => (t.visual ? `/d/${deckId}/l/${t.id}` : `/d/${deckId}/t/${t.id}`);
