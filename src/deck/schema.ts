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
  sections: z.array(z.strictObject({ heading: text(200), body: text(6000) })).max(20).optional(),
  terms: z.array(z.strictObject({ term: text(200), meaning: text(1000) })).max(60).optional(),
  sources: z.array(https).max(10).optional(),
});

const Topic = z.strictObject({ id, title: text(200), description: text(1000).optional(), lesson: Lesson.optional() });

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

export const Deck = z
  .strictObject({
    schemaVersion: z.union([z.literal(1), z.literal(2)], 'schemaVersion phải là 1 hoặc 2'),
    deck: z.strictObject({
      id,
      title: text(200),
      version: text(40),
      language: z.string().min(2).max(35).optional(),
      project: text(100).optional(),
      description: text(1000).optional(),
    }),
    overview: Overview.optional(),
    topics: z.array(Topic).min(1).max(500),
    questions: z.array(Question).min(1).max(MAX_QUESTIONS),
    scenarios: z.array(Scenario).max(MAX_SCENARIOS).optional(),
    examTemplates: z.array(ExamTemplate).max(20).optional(),
  })
  // Rules across fields, which one field's schema cannot say.
  .superRefine((d, ctx) => {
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
      if (q.type === 'single' && q.answer >= q.choices.length)
        issue(['questions', i, 'answer'], 'answer nằm ngoài danh sách choices');
      if (q.type === 'multi') {
        if (new Set(q.answer).size !== q.answer.length) issue(['questions', i, 'answer'], 'answer có số trùng');
        if (q.answer.some((a) => a >= q.choices.length))
          issue(['questions', i, 'answer'], 'answer nằm ngoài danh sách choices');
      }
    });
    // A v1 file with v2 parts was written for a newer app: say so, instead of half reading it.
    if (d.schemaVersion === 1) {
      if (d.overview) issue(['overview'], 'overview cần schemaVersion 2');
      if (d.scenarios) issue(['scenarios'], 'scenarios cần schemaVersion 2');
      d.topics.forEach((t, i) => t.lesson && issue(['topics', i, 'lesson'], 'lesson cần schemaVersion 2'));
    }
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
        else if (n > (perTopic.get(topic) ?? 0))
          issue(['examTemplates', i, 'distribution', topic], `topic chỉ có ${perTopic.get(topic) ?? 0} câu`);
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
