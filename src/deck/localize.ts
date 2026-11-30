import { type Deck, LANGS, type Lang, type Overlay } from './schema';

// A deck in another language (v3, owner 2026-11-28: "English, Vietnamese, German, translated to an
// academic standard"). The @GenDeck skill writes the deck in one language and its translations as
// an overlay keyed like the deck (see `translations` in schema.ts). Here the overlay is laid over a
// copy of the deck, so every screen and the whole engine keep reading a plain Deck: ids, answers,
// codes and numbers are the same in every language, and so is the progress kept by id. What the
// overlay leaves out stays in the deck's own language.

// The deck's own language, as one of the app's three, when it is one of them.
export function baseLang(deck: Deck): Lang | null {
  const l = (deck.deck.language ?? 'vi').toLowerCase().slice(0, 2);
  return (LANGS as readonly string[]).includes(l) ? (l as Lang) : null;
}

// The languages a deck can be read in, its own first.
export function contentLangs(deck: Deck): Lang[] {
  const base = baseLang(deck);
  const out: Lang[] = base ? [base] : [];
  for (const l of LANGS) if (l !== base && deck.translations?.[l]) out.push(l);
  return out;
}

export const readableIn = (deck: Deck, lang: Lang) => contentLangs(deck).includes(lang);

// One translated deck per deck object and language: screens ask on every render.
const cache = new WeakMap<Deck, Map<Lang, Deck>>();

export function localize(deck: Deck, lang: Lang): Deck {
  const o = deck.translations?.[lang];
  if (!o || baseLang(deck) === lang) return deck;
  let byLang = cache.get(deck);
  if (!byLang) cache.set(deck, (byLang = new Map()));
  let out = byLang.get(lang);
  if (!out) byLang.set(lang, (out = overlay(deck, o, lang)));
  return out;
}

// A list in the overlay replaces the deck's only when it has the same length (the schema checks
// that, this is the guard for a deck that skipped the check).
const sameList = <T>(tr: T[] | undefined, base: T[]): T[] => (tr && tr.length === base.length ? tr : base);
const pick = <T>(tr: T | undefined, base: T): T => (tr === undefined ? base : tr);

function overlay(d: Deck, o: Overlay, lang: Lang): Deck {
  return {
    ...d,
    deck: { ...d.deck, language: lang, title: pick(o.deck?.title, d.deck.title), ...optional('description', o.deck?.description, d.deck.description) },
    ...(d.overview && {
      overview: { summary: pick(o.overview?.summary, d.overview.summary), keyPoints: sameList(o.overview?.keyPoints, d.overview.keyPoints) },
    }),
    ...(d.chapters && {
      chapters: d.chapters.map((c) => {
        const t = o.chapters?.[c.id];
        return t ? { ...c, title: pick(t.title, c.title), ...optional('summary', t.summary, c.summary) } : c;
      }),
    }),
    topics: d.topics.map((t) => {
      const tt = o.topics?.[t.id];
      if (!tt) return t;
      const lesson = t.lesson && tt.lesson ? { ...t.lesson, ...lessonOver(t.lesson, tt.lesson) } : t.lesson;
      const visual = t.visual && tt.visual ? visualOver(t.visual, tt.visual) : t.visual;
      return {
        ...t,
        title: pick(tt.title, t.title),
        ...optional('description', tt.description, t.description),
        ...(lesson && { lesson }),
        ...(visual && { visual }),
      };
    }),
    questions: d.questions.map((q) => {
      const qt = o.questions?.[q.id];
      if (!qt) return q;
      const base = { ...q, prompt: pick(qt.prompt, q.prompt), ...optional('explanation', qt.explanation, q.explanation) };
      return base.type === 'text' ? base : { ...base, choices: sameList(qt.choices, base.choices) };
    }),
    ...(d.scenarios && {
      scenarios: d.scenarios.map((x) => {
        const t = o.scenarios?.[x.id];
        if (!t) return x;
        return {
          ...x,
          title: pick(t.title, x.title),
          situation: pick(t.situation, x.situation),
          question: pick(t.question, x.question),
          modelAnswer: pick(t.modelAnswer, x.modelAnswer),
          keyPoints: sameList(t.keyPoints, x.keyPoints),
          ...(x.followUps && { followUps: sameList(t.followUps, x.followUps) }),
        };
      }),
    }),
    ...(d.examTemplates && { examTemplates: d.examTemplates.map((x) => ({ ...x, title: pick(o.examTemplates?.[x.id]?.title, x.title) })) }),
  };
}

// A field that may be absent stays absent unless the deck has it.
function optional<K extends string>(key: K, tr: string | undefined, base: string | undefined): { [P in K]?: string } {
  return base === undefined ? {} : ({ [key]: pick(tr, base) } as { [P in K]?: string });
}

type LessonT = NonNullable<Deck['topics'][number]['lesson']>;
type LessonTr = NonNullable<NonNullable<NonNullable<Overlay['topics']>[string]['lesson']>>;
function lessonOver(l: LessonT, t: LessonTr): Partial<LessonT> {
  return {
    summary: pick(t.summary, l.summary),
    keyPoints: sameList(t.keyPoints, l.keyPoints),
    ...(l.sections && { sections: sameList(t.sections, l.sections) }),
    ...(l.terms && { terms: sameList(t.terms, l.terms) }),
  };
}

type VisualT = NonNullable<Deck['topics'][number]['visual']>;
type VisualTr = NonNullable<NonNullable<NonNullable<Overlay['topics']>[string]['visual']>>;
function visualOver(v: VisualT, t: VisualTr): VisualT {
  return {
    ...v,
    ...(v.goals && { goals: v.goals.map((g, i) => ({ ...g, text: t.goals?.length === v.goals!.length ? t.goals[i] : g.text })) }),
    ...(v.metrics && { metrics: v.metrics.map((m) => ({ ...m, label: pick(t.metrics?.[m.id], m.label) })) }),
    ...(v.legend && { legend: v.legend.map((g, i) => ({ ...g, label: t.legend?.length === v.legend!.length ? t.legend[i] : g.label })) }),
    entities: v.entities.map((e) => {
      const et = t.entities?.[e.id];
      return et ? { ...e, label: pick(et.label, e.label), ...optional('sub', et.sub, e.sub), ...optional('about', et.about, e.about) } : e;
    }),
    ...(v.links && { links: v.links.map((l) => (t.links?.[l.id] !== undefined ? { ...l, label: t.links[l.id] } : l)) }),
    steps: v.steps.map((s) => {
      const st = t.steps?.[s.id];
      if (!st) return s;
      const sc = s.scene;
      const byPos = <T, K extends keyof T>(xs: T[] | undefined, tr: string[] | undefined, key: K) =>
        xs && (tr && tr.length === xs.length ? xs.map((x, i) => ({ ...x, [key]: tr[i] })) : xs);
      return {
        ...s,
        short: pick(st.short, s.short),
        title: pick(st.title, s.title),
        body: pick(st.body, s.body),
        ...(s.callout && { callout: { ...s.callout, text: pick(st.callout, s.callout.text) } }),
        ...(s.changes && { changes: byPos(s.changes, st.changes, 'text') }),
        ...(s.points && { points: sameList(st.points, s.points) }),
        ...optional('next', st.next, s.next),
        ...(s.metrics && {
          metrics: Object.fromEntries(Object.entries(s.metrics).map(([k, m]) => [k, { ...m, value: pick(st.metrics?.[k], m.value) }])),
        }),
        scene: {
          ...sc,
          ...((sc.labels || st.labels) && { labels: { ...sc.labels, ...st.labels } }),
          ...(sc.flows && {
            flows: byPos(sc.flows, st.flows, 'label')!.map((f, i) =>
              f.about !== undefined && st.flowsAbout?.length === sc.flows!.length ? { ...f, about: pick(st.flowsAbout[i], f.about) } : f,
            ),
          }),
          ...(sc.marks && { marks: byPos(sc.marks, st.marks, 'text') }),
          ...(sc.panel && {
            panel: { ...sc.panel, title: pick(st.panel?.title, sc.panel.title), lines: sameList(st.panel?.lines, sc.panel.lines) },
          }),
        },
      };
    }),
  };
}
