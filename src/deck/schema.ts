import { z } from 'zod';

// Deck schema v1 and v2: the file the @GenDeck skill writes in a Claude project and this app
// imports. Every rule here mirrors the skill's own validator (sections 4 and 6 of
// skill/gendeck/SKILL.md), so a file that prints OK there imports here. Objects are strict: an
// unknown key is refused, never dropped, so a typo ("explaination") is caught instead of silently
// losing the text.
//   v1: topics, questions, mock exams.
//   v2 (app 1.2, owner 2026-11-18: "learn means reading the material, condensed to its core"):
//       adds what is read (the whole material's core in `overview`, each module's `lesson`) and
//       interview practice on real scenarios (`scenarios`), kept apart from the mock exams.
//   v3 (app 1.3, owner 2026-11-28: "learning is the whole GenDeck part"): a course read from a
//       technology's official docs, built chapter by chapter (`chapters`, `topic.chapterId`); a
//       lesson told as steps, each with an isometric scene that changes (`topic.visual`); and the
//       same deck in other languages (`translations`, an overlay keyed by id, see localize.ts).

export const ID = /^[a-z0-9][a-z0-9._-]{0,79}$/;
const IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const HTTPS = /^https:\/\/[^\s<>"']+$/;
export const MAX_IMAGE_BYTES = 1024 * 1024;
export const MAX_QUESTIONS = 5000;

const id = z.string().regex(ID, 'id: a-z 0-9 . _ - (chữ thường, ≤ 80)');
const text = (max: number) => z.string().trim().min(1, 'không được trống').max(max, `tối đa ${max} ký tự`);

// A data: URL holds base64, 4 characters for every 3 bytes.
const image = z
  .string()
  .regex(IMAGE, 'ảnh phải là data:image/png|jpeg|webp;base64,…')
  .refine((s) => ((s.length - s.indexOf(',') - 1) * 3) / 4 <= MAX_IMAGE_BYTES, 'ảnh tối đa 1 MB');

const common = {
  id,
  topicId: id,
  prompt: text(4000),
  image: image.optional(),
  critical: z.boolean().optional(),
  explanation: text(4000).optional(),
  source: z.string().regex(HTTPS, 'source phải là URL https').max(2000).optional(),
  tags: z.array(text(50)).max(20).optional(),
};
const choices = z.array(text(1000)).min(2, 'ít nhất 2 lựa chọn').max(8, 'tối đa 8 lựa chọn');

const Single = z.strictObject({ ...common, type: z.literal('single'), choices, answer: z.int().nonnegative() });
const Multi = z.strictObject({
  ...common,
  type: z.literal('multi'),
  choices,
  answer: z.array(z.int().nonnegative()).min(1),
});
const Text = z.strictObject({
  ...common,
  type: z.literal('text'),
  accept: z.array(text(1000)).min(1).max(10),
  caseSensitive: z.boolean().optional(),
});
export const Question = z.discriminatedUnion('type', [Single, Multi, Text]);

const https = z.string().regex(HTTPS, 'phải là URL https').max(2000);

// What one reads before answering anything: the module in a few sentences, its core ideas
// ("kiến thức cốt lõi", which replaced the driving-licence app's "câu điểm liệt"), a short
// condensed reading in sections, and its terms. Plain text only, like every other field.
const Lesson = z.strictObject({
  summary: text(2000),
  keyPoints: z.array(text(600)).min(1, 'ít nhất 1 ý cốt lõi').max(20, 'tối đa 20 ý cốt lõi'),
  sections: z
    .array(z.strictObject({ heading: text(200), body: text(6000) }))
    .max(20)
    .optional(),
  terms: z
    .array(z.strictObject({ term: text(200), meaning: text(1000) }))
    .max(60)
    .optional(),
  sources: z.array(https).max(10).optional(),
});

// --- v3: a lesson told in steps over one isometric scene (the @GenDeck skill, section 4) -----------

export const KINDS = [
  'client',
  'user',
  'attacker',
  'server',
  'gateway',
  'service',
  'db',
  'storage',
  'queue',
  'cache',
  'key',
  'chain',
  'contract',
  'wallet',
  'external',
  'doc',
] as const;
// Optional pictogram on a thing's top face, so two things of the same kind (two n8n nodes, say)
// still look different. Purely visual: the kind keeps deciding the shape.
export const ICONS = [
  'webhook', 'mail', 'sheet', 'chat', 'ai', 'code', 'http', 'clock', 'filter', 'loop',
  'merge', 'wait', 'alert', 'file', 'globe', 'memory', 'lock', 'pin', 'search', 'database',
] as const;
export const TONES = ['request', 'response', 'danger', 'secure', 'data', 'neutral'] as const;
export const STEP_KINDS = ['problem', 'solution', 'concept', 'technique', 'warning', 'recap'] as const;
const tone = z.enum(TONES, 'tone: request|response|danger|secure|data|neutral');
const coord = z.number().min(0, 'toạ độ 0–12').max(12, 'toạ độ 0–12');

// The stage, declared once per lesson: things on a grid and the lines between them. A step only
// shows or hides them, so nothing moves under the learner's eyes between steps.
const Entity = z.strictObject({
  id,
  kind: z.enum(KINDS, 'kind lạ'),
  label: text(40),
  sub: text(60).optional(),
  x: coord,
  y: coord,
  tone: tone.optional(),
  icon: z.enum(ICONS, 'icon lạ').optional(),
  about: text(300).optional(), // its role in this lesson, shown when the learner taps it
});
const Link = z.strictObject({ id, from: id, to: id, label: text(40).optional(), style: z.enum(['solid', 'dashed']).optional() });
const Flow = z.strictObject({
  path: z.array(id).min(2).max(8),
  tone,
  reply: tone.optional(),
  label: text(40).optional(),
  about: text(200).optional(), // what this piece of data is, shown when the learner taps it
});
const Mark = z.strictObject({ on: id, text: text(40), tone });
const Panel = z.strictObject({ title: text(60), lines: z.array(text(90)).min(1).max(6), highlight: z.int().min(0).optional() });
const Scene = z.strictObject({
  show: z.array(id).min(1).max(40),
  focus: z.array(id).max(20).optional(),
  alert: z.array(id).max(20).optional(),
  labels: z.record(z.string(), text(40)).optional(),
  flows: z.array(Flow).max(4).optional(),
  marks: z.array(Mark).max(5).optional(),
  panel: Panel.optional(),
});
const Step = z.strictObject({
  id,
  short: text(24),
  kind: z.enum(STEP_KINDS, 'kind bước lạ'),
  title: text(140),
  body: text(1500),
  callout: z.strictObject({ tone: z.enum(['warn', 'tip', 'info']), text: text(500) }).optional(),
  changes: z
    .array(z.strictObject({ op: z.enum(['add', 'change', 'remove']), text: text(200) }))
    .max(6)
    .optional(),
  scene: Scene,
  metrics: z.record(z.string(), z.strictObject({ value: text(30), tone: z.enum(['good', 'bad', 'neutral']).optional() })).optional(),
  points: z.array(text(200)).min(1).max(8).optional(),
  next: text(300).optional(),
});
const Visual = z.strictObject({
  minutes: z.int().min(1).max(120).optional(),
  level: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  goals: z
    .array(z.strictObject({ text: text(200), step: id }))
    .max(8)
    .optional(),
  metrics: z
    .array(z.strictObject({ id, label: text(30) }))
    .max(4)
    .optional(),
  legend: z
    .array(z.strictObject({ tone, label: text(40) }))
    .max(6)
    .optional(),
  entities: z.array(Entity).min(1).max(16),
  links: z.array(Link).max(24).optional(),
  steps: z.array(Step).min(3, 'ít nhất 3 bước').max(16, 'tối đa 16 bước'),
});

const Topic = z.strictObject({
  id,
  title: text(200),
  description: text(1000).optional(),
  lesson: Lesson.optional(),
  chapterId: id.optional(), // v3
  visual: Visual.optional(), // v3
});

const Chapter = z.strictObject({ id, title: text(200), summary: text(1000).optional() });

// The core of the whole material, read first.
const Overview = z.strictObject({
  summary: text(3000),
  keyPoints: z.array(text(600)).min(1, 'ít nhất 1 ý cốt lõi').max(30, 'tối đa 30 ý cốt lõi'),
});

// An interview question on a real situation: no answer the app can check, so the learner answers
// (typed or aloud), then compares with the model answer and the points it must contain, and rates
// themself. Kept apart from questions: scenarios never enter a mock exam.
const Scenario = z.strictObject({
  id,
  topicId: id,
  title: text(200),
  situation: text(4000),
  question: text(1000),
  modelAnswer: text(6000),
  keyPoints: z.array(text(500)).min(1, 'ít nhất 1 ý cần có').max(12, 'tối đa 12 ý cần có'),
  followUps: z.array(text(500)).max(6).optional(),
  source: https.optional(),
  tags: z.array(text(50)).max(20).optional(),
});
export const MAX_SCENARIOS = 1000;

const ExamTemplate = z.strictObject({
  id,
  title: text(200),
  count: z.int().min(1).max(200),
  passScore: z.int().min(1),
  minutes: z.int().min(1).max(300),
  distribution: z.record(z.string(), z.int().min(1)).optional(),
  failOnCriticalWrong: z.boolean().optional(), // read for old files, ignored since 1.2 (no knockout rule)
  fixedSets: z.int().min(0).max(50).optional(),
});

// --- v3: the same deck in other languages ----------------------------------------------------------
// One overlay per language, keyed like the deck itself: objects with an id by that id, lists without
// one by position (same length as in the deck, so a choice keeps its number and `answer` stays right).
// Every field is optional: what is missing shows in the deck's own language. Identifiers, codes,
// `accept` answers and numbers are never translated, so they are not here.
const tx = (max: number) => text(max).optional();
const list = (max: number, n: number) => z.array(text(max)).max(n).optional();
const byId = <T extends z.ZodType>(v: T) => z.record(z.string(), v).optional();
const StepTr = z.strictObject({
  short: tx(24),
  title: tx(140),
  body: tx(1500),
  callout: tx(500),
  changes: list(200, 6),
  points: list(200, 8),
  next: tx(300),
  metrics: byId(text(30)), // metric id → this step's value
  labels: byId(text(40)), // link id → this step's label
  flows: list(40, 4), // by position: each flow's label
  flowsAbout: list(200, 4), // by position: each flow's about
  marks: list(40, 5),
  panel: z.strictObject({ title: tx(60), lines: list(90, 6) }).optional(),
});
const VisualTr = z.strictObject({
  goals: list(200, 8),
  metrics: byId(text(30)), // metric id → label
  legend: list(40, 6),
  entities: byId(z.strictObject({ label: tx(40), sub: tx(60), about: tx(300) })),
  links: byId(text(40)), // link id → label
  steps: byId(StepTr),
});
const LessonTr = z.strictObject({
  summary: tx(2000),
  keyPoints: list(600, 20),
  sections: z
    .array(z.strictObject({ heading: text(200), body: text(6000) }))
    .max(20)
    .optional(),
  terms: z
    .array(z.strictObject({ term: text(200), meaning: text(1000) }))
    .max(60)
    .optional(),
});
const Overlay = z.strictObject({
  deck: z.strictObject({ title: tx(200), description: tx(1000) }).optional(),
  overview: z.strictObject({ summary: tx(3000), keyPoints: list(600, 30) }).optional(),
  chapters: byId(z.strictObject({ title: tx(200), summary: tx(1000) })),
  topics: byId(z.strictObject({ title: tx(200), description: tx(1000), lesson: LessonTr.optional(), visual: VisualTr.optional() })),
  questions: byId(z.strictObject({ prompt: tx(4000), choices: list(1000, 8), explanation: tx(4000) })),
  scenarios: byId(
    z.strictObject({ title: tx(200), situation: tx(4000), question: tx(1000), modelAnswer: tx(6000), keyPoints: list(500, 12), followUps: list(500, 6) }),
  ),
  examTemplates: byId(z.strictObject({ title: text(200) })),
});
export const LANGS = ['vi', 'en', 'de'] as const;
export type Lang = (typeof LANGS)[number];
const Translations = z.strictObject({ vi: Overlay.optional(), en: Overlay.optional(), de: Overlay.optional() });

const DeckBase = z.strictObject({
  schemaVersion: z.union([z.literal(1), z.literal(2), z.literal(3)], 'schemaVersion phải là 1, 2 hoặc 3'),
  deck: z.strictObject({
    id,
    title: text(200),
    version: text(40),
    language: z.string().min(2).max(35).optional(),
    project: text(100).optional(),
    description: text(1000).optional(),
  }),
  overview: Overview.optional(),
  chapters: z.array(Chapter).min(1).max(50).optional(), // v3
  topics: z.array(Topic).min(1).max(500),
  questions: z.array(Question).min(1).max(MAX_QUESTIONS),
  scenarios: z.array(Scenario).max(MAX_SCENARIOS).optional(),
  examTemplates: z.array(ExamTemplate).max(20).optional(),
  translations: Translations.optional(), // v3
});

// Rules across fields, which one field's schema cannot say.
export const Deck = DeckBase.superRefine((d, ctx) => {
  const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
  const topics = new Set<string>();
  d.topics.forEach((t, i) => {
    if (topics.has(t.id)) issue(['topics', i, 'id'], `id trùng: ${t.id}`);
    topics.add(t.id);
  });
  const ids = new Set<string>();
  const perTopic = new Map<string, number>();
  d.questions.forEach((q, i) => {
    if (ids.has(q.id)) issue(['questions', i, 'id'], `id trùng: ${q.id}`);
    ids.add(q.id);
    if (!topics.has(q.topicId)) issue(['questions', i, 'topicId'], `topicId không tồn tại: ${q.topicId}`);
    perTopic.set(q.topicId, (perTopic.get(q.topicId) ?? 0) + 1);
    if (q.type === 'single' && q.answer >= q.choices.length) issue(['questions', i, 'answer'], 'answer nằm ngoài danh sách choices');
    if (q.type === 'multi') {
      if (new Set(q.answer).size !== q.answer.length) issue(['questions', i, 'answer'], 'answer có số trùng');
      if (q.answer.some((a) => a >= q.choices.length)) issue(['questions', i, 'answer'], 'answer nằm ngoài danh sách choices');
    }
  });
  // A v1 file with v2 parts was written for a newer app: say so, instead of half reading it.
  if (d.schemaVersion === 1) {
    if (d.overview) issue(['overview'], 'overview cần schemaVersion 2');
    if (d.scenarios) issue(['scenarios'], 'scenarios cần schemaVersion 2');
    d.topics.forEach((t, i) => t.lesson && issue(['topics', i, 'lesson'], 'lesson cần schemaVersion 2'));
  }
  if (d.schemaVersion < 3) {
    if (d.chapters) issue(['chapters'], 'chapters cần schemaVersion 3');
    if (d.translations) issue(['translations'], 'translations cần schemaVersion 3');
    d.topics.forEach((t, i) => {
      if (t.chapterId) issue(['topics', i, 'chapterId'], 'chapterId cần schemaVersion 3');
      if (t.visual) issue(['topics', i, 'visual'], 'visual cần schemaVersion 3');
    });
  }
  const chapters = new Set<string>();
  (d.chapters ?? []).forEach((c, i) => {
    if (chapters.has(c.id)) issue(['chapters', i, 'id'], `id trùng: ${c.id}`);
    chapters.add(c.id);
  });
  d.topics.forEach((t, i) => {
    if (t.chapterId && !chapters.has(t.chapterId)) issue(['topics', i, 'chapterId'], `chapter không tồn tại: ${t.chapterId}`);
    if (t.visual) checkVisual(t.visual, ['topics', i, 'visual'], issue);
  });
  if (d.translations) checkTranslations(d, issue);
  const scenarios = new Set<string>();
  (d.scenarios ?? []).forEach((sc, i) => {
    if (scenarios.has(sc.id)) issue(['scenarios', i, 'id'], `id trùng: ${sc.id}`);
    scenarios.add(sc.id);
    if (!topics.has(sc.topicId)) issue(['scenarios', i, 'topicId'], `topicId không tồn tại: ${sc.topicId}`);
  });
  const exams = new Set<string>();
  (d.examTemplates ?? []).forEach((t, i) => {
    if (exams.has(t.id)) issue(['examTemplates', i, 'id'], `id trùng: ${t.id}`);
    exams.add(t.id);
    if (t.count > d.questions.length) issue(['examTemplates', i, 'count'], 'count lớn hơn tổng số câu');
    if (t.passScore > t.count) issue(['examTemplates', i, 'passScore'], 'passScore lớn hơn count');
    if (!t.distribution) return;
    let sum = 0;
    for (const [topic, n] of Object.entries(t.distribution)) {
      sum += n;
      if (!topics.has(topic)) issue(['examTemplates', i, 'distribution', topic], 'topic không tồn tại');
      else if (n > (perTopic.get(topic) ?? 0)) issue(['examTemplates', i, 'distribution', topic], `topic chỉ có ${perTopic.get(topic) ?? 0} câu`);
    }
    if (sum !== t.count) issue(['examTemplates', i, 'distribution'], `tổng distribution (${sum}) ≠ count (${t.count})`);
  });
});

export type Deck = z.infer<typeof Deck>;
export type Question = z.infer<typeof Question>;
export type Topic = z.infer<typeof Topic>;
export type Lesson = z.infer<typeof Lesson>;
export type Scenario = z.infer<typeof Scenario>;
export type ExamTemplate = z.infer<typeof ExamTemplate>;

type Issue = (path: (string | number)[], message: string) => void;
type VisualT = z.infer<typeof Visual>;

// What one lesson's stage and steps must agree on (the skill's validator says the same).
function checkVisual(v: VisualT, at: (string | number)[], issue: Issue) {
  const ents = new Map(v.entities.map((e) => [e.id, e]));
  const ids = new Set<string>();
  v.entities.forEach((e, k) => {
    if (ids.has(e.id)) issue([...at, 'entities', k, 'id'], `id trùng: ${e.id}`);
    ids.add(e.id);
  });
  for (let a = 0; a < v.entities.length; a++)
    for (let b = a + 1; b < v.entities.length; b++) {
      const p = v.entities[a];
      const q = v.entities[b];
      if (Math.abs(p.x - q.x) + Math.abs(p.y - q.y) < 2) issue([...at, 'entities'], `${p.id} và ${q.id} quá gần (cần |dx|+|dy| ≥ 2)`);
    }
  const links = new Map((v.links ?? []).map((l) => [l.id, l]));
  (v.links ?? []).forEach((l, k) => {
    if (ids.has(l.id)) issue([...at, 'links', k, 'id'], `id trùng: ${l.id}`);
    ids.add(l.id);
    if (!ents.has(l.from) || !ents.has(l.to) || l.from === l.to) issue([...at, 'links', k], 'from/to phải là 2 entity khác nhau');
  });
  const metrics = new Set((v.metrics ?? []).map((m) => m.id));
  const steps = new Set<string>();
  v.steps.forEach((s, k) => {
    if (steps.has(s.id)) issue([...at, 'steps', k, 'id'], `id trùng: ${s.id}`);
    steps.add(s.id);
  });
  (v.goals ?? []).forEach((g, k) => !steps.has(g.step) && issue([...at, 'goals', k, 'step'], `step không tồn tại: ${g.step}`));
  v.steps.forEach((s, k) => {
    const p = [...at, 'steps', k];
    const show = new Set(s.scene.show);
    for (const x of show) {
      if (!ents.has(x) && !links.has(x)) issue([...p, 'scene', 'show'], `id lạ ${x}`);
      const l = links.get(x);
      if (l && !(show.has(l.from) && show.has(l.to))) issue([...p, 'scene', 'show'], `link ${x} hiện nhưng thiếu đầu mút`);
    }
    for (const f of ['focus', 'alert'] as const) for (const x of s.scene[f] ?? []) if (!show.has(x)) issue([...p, 'scene', f], `${x} không nằm trong show`);
    for (const lk of Object.keys(s.scene.labels ?? {})) if (!links.has(lk) || !show.has(lk)) issue([...p, 'scene', 'labels', lk], 'phải là link đang hiện');
    (s.scene.flows ?? []).forEach((f, j) => {
      for (const x of f.path) if (!ents.has(x) || !show.has(x)) issue([...p, 'scene', 'flows', j, 'path'], `${x} không hiện`);
      for (let m = 1; m < f.path.length; m++) {
        const [a, b] = [f.path[m - 1], f.path[m]];
        const ok = [...links.values()].some((l) => show.has(l.id) && ((l.from === a && l.to === b) || (l.from === b && l.to === a)));
        if (!ok) issue([...p, 'scene', 'flows', j, 'path'], `${a}→${b} không có link đang hiện`);
      }
    });
    (s.scene.marks ?? []).forEach((m, j) => (!ents.has(m.on) || !show.has(m.on)) && issue([...p, 'scene', 'marks', j, 'on'], 'phải là entity đang hiện'));
    const panel = s.scene.panel;
    if (panel?.highlight !== undefined && panel.highlight >= panel.lines.length) issue([...p, 'scene', 'panel', 'highlight'], 'highlight vượt số dòng');
    for (const mk of Object.keys(s.metrics ?? {})) if (!metrics.has(mk)) issue([...p, 'metrics', mk], 'metric không khai báo');
  });
  const last = v.steps[v.steps.length - 1];
  if (last && last.kind !== 'recap') issue([...at, 'steps'], 'bước cuối phải là recap');
}

// A translation may only name what the deck has, and lists keep their length.
function checkTranslations(d: z.infer<typeof DeckBase>, issue: Issue) {
  const same = (path: (string | number)[], tr: unknown[] | undefined, base: unknown[] | undefined) => {
    if (tr && tr.length !== (base?.length ?? 0)) issue(path, `cần đúng ${base?.length ?? 0} phần tử như bản gốc`);
  };
  const ids = <T extends { id: string }>(xs: T[] | undefined) => new Map((xs ?? []).map((x) => [x.id, x]));
  const unknown = (path: (string | number)[], keys: string[], known: Map<string, unknown> | Set<string>) => {
    for (const k of keys) if (!known.has(k)) issue([...path, k], 'id không có trong bộ đề');
  };
  for (const lang of LANGS) {
    const o = d.translations?.[lang];
    if (!o) continue;
    const at = ['translations', lang];
    same([...at, 'overview', 'keyPoints'], o.overview?.keyPoints, d.overview?.keyPoints);
    if (o.overview && !d.overview) issue([...at, 'overview'], 'bộ đề không có overview');
    const chapters = ids(d.chapters);
    unknown([...at, 'chapters'], Object.keys(o.chapters ?? {}), chapters);
    const topics = ids(d.topics);
    unknown([...at, 'topics'], Object.keys(o.topics ?? {}), topics);
    for (const [tid, tt] of Object.entries(o.topics ?? {})) {
      const t = topics.get(tid);
      if (!t) continue;
      const tp = [...at, 'topics', tid];
      if (tt.lesson) {
        if (!t.lesson) issue([...tp, 'lesson'], 'topic không có lesson');
        same([...tp, 'lesson', 'keyPoints'], tt.lesson.keyPoints, t.lesson?.keyPoints);
        same([...tp, 'lesson', 'sections'], tt.lesson.sections, t.lesson?.sections);
        same([...tp, 'lesson', 'terms'], tt.lesson.terms, t.lesson?.terms);
      }
      const v = t.visual;
      const vt = tt.visual;
      if (!vt) continue;
      if (!v) {
        issue([...tp, 'visual'], 'topic không có visual');
        continue;
      }
      same([...tp, 'visual', 'goals'], vt.goals, v.goals);
      same([...tp, 'visual', 'legend'], vt.legend, v.legend);
      unknown([...tp, 'visual', 'metrics'], Object.keys(vt.metrics ?? {}), new Set((v.metrics ?? []).map((m) => m.id)));
      unknown([...tp, 'visual', 'entities'], Object.keys(vt.entities ?? {}), ids(v.entities));
      unknown([...tp, 'visual', 'links'], Object.keys(vt.links ?? {}), ids(v.links));
      const steps = ids(v.steps);
      unknown([...tp, 'visual', 'steps'], Object.keys(vt.steps ?? {}), steps);
      for (const [sid, st] of Object.entries(vt.steps ?? {})) {
        const s = steps.get(sid);
        if (!s) continue;
        const sp = [...tp, 'visual', 'steps', sid];
        same([...sp, 'changes'], st.changes, s.changes);
        same([...sp, 'points'], st.points, s.points);
        same([...sp, 'flows'], st.flows, s.scene.flows);
        same([...sp, 'flowsAbout'], st.flowsAbout, s.scene.flows);
        same([...sp, 'marks'], st.marks, s.scene.marks);
        same([...sp, 'panel', 'lines'], st.panel?.lines, s.scene.panel?.lines);
        if (st.panel && !s.scene.panel) issue([...sp, 'panel'], 'bước không có panel');
        if (st.callout && !s.callout) issue([...sp, 'callout'], 'bước không có callout');
        unknown([...sp, 'metrics'], Object.keys(st.metrics ?? {}), new Set(Object.keys(s.metrics ?? {})));
        unknown([...sp, 'labels'], Object.keys(st.labels ?? {}), ids(v.links));
      }
    }
    const questions = ids(d.questions);
    unknown([...at, 'questions'], Object.keys(o.questions ?? {}), questions);
    for (const [qid, qt] of Object.entries(o.questions ?? {})) {
      const q = questions.get(qid);
      if (!q || !qt.choices) continue;
      if (q.type === 'text') issue([...at, 'questions', qid, 'choices'], 'câu dạng text không có choices');
      else same([...at, 'questions', qid, 'choices'], qt.choices, q.choices);
    }
    const scenarios = ids(d.scenarios);
    unknown([...at, 'scenarios'], Object.keys(o.scenarios ?? {}), scenarios);
    for (const [sid, st] of Object.entries(o.scenarios ?? {})) {
      const x = scenarios.get(sid);
      if (!x) continue;
      same([...at, 'scenarios', sid, 'keyPoints'], st.keyPoints, x.keyPoints);
      same([...at, 'scenarios', sid, 'followUps'], st.followUps, x.followUps);
    }
    unknown([...at, 'examTemplates'], Object.keys(o.examTemplates ?? {}), ids(d.examTemplates));
  }
}

export type Chapter = z.infer<typeof Chapter>;
export type Visual = z.infer<typeof Visual>;
export type Step = z.infer<typeof Step>;
export type Entity = z.infer<typeof Entity>;
export type Overlay = z.infer<typeof Overlay>;
export type Tone = (typeof TONES)[number];
