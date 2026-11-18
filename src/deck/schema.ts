import { z } from 'zod';

// Deck schema v1: the file the @GenDeck skill writes in a Claude project and this app imports.
// Every rule here mirrors the skill's own validator (section 4 and 6 of gendeck/SKILL.md), so a
// file that prints OK there imports here. Objects are strict: an unknown key is refused, never
// dropped, so a typo ("explaination") is caught instead of silently losing the text.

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

const Topic = z.strictObject({ id, title: text(200), description: text(1000).optional() });

const ExamTemplate = z.strictObject({
  id,
  title: text(200),
  count: z.int().min(1).max(200),
  passScore: z.int().min(1),
  minutes: z.int().min(1).max(300),
  distribution: z.record(z.string(), z.int().min(1)).optional(),
  failOnCriticalWrong: z.boolean().optional(),
  fixedSets: z.int().min(0).max(50).optional(),
});

export const Deck = z
  .strictObject({
    schemaVersion: z.literal(1, 'schemaVersion phải là 1'),
    deck: z.strictObject({
      id,
      title: text(200),
      version: text(40),
      language: z.string().min(2).max(35).optional(),
      project: text(100).optional(),
      description: text(1000).optional(),
    }),
    topics: z.array(Topic).min(1).max(500),
    questions: z.array(Question).min(1).max(MAX_QUESTIONS),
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
export type ExamTemplate = z.infer<typeof ExamTemplate>;
