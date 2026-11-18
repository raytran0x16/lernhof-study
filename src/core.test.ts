import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseDeck } from './deck/parse';
import type { Deck } from './deck/schema';
import { isRight } from './engine/answer';
import { drawExam, fixedSeed, quotas, scoreExam, startExam, templatesOf } from './engine/exam';
import { lessonOf } from './deck/course-pack';
import { keepProgress, mergeSummary } from './engine/merge';
import { countsOf, emptyProgress, inScope, isRead, rateScenario, readCounts, record, scenarioStatus, setRead, statusOf, toggleMark } from './engine/progress';
import { pickMock } from './engine/interview';

const raw = readFileSync(new URL('../samples/sap-mm-demo.deck.json', import.meta.url), 'utf8');
const sample = (): Deck => {
  const r = parseDeck(raw);
  if (!r.ok) throw new Error(r.problems.join('\n'));
  return r.deck;
};
const edit = (change: (d: any) => void) => {
  const d = JSON.parse(raw);
  change(d);
  return parseDeck(JSON.stringify(d));
};
const problems = (r: ReturnType<typeof parseDeck>) => (r.ok ? [] : r.problems).join('\n');

describe('import', () => {
  it('takes the GenDeck sample, also inside a ```json fence', () => {
    expect(sample().questions).toHaveLength(12);
    expect(parseDeck('Đây là deck:\n```json\n' + raw + '\n```').ok).toBe(true);
  });
  it('refuses an unknown key instead of dropping it', () => {
    expect(problems(edit((d) => (d.questions[0].explaination = 'x')))).toContain('questions.0: key lạ explaination');
  });
  it('checks rules across fields, all at once', () => {
    const r = edit((d) => {
      d.questions[0].answer = 9;
      d.questions[1].topicId = 'nope';
      d.questions[2].id = d.questions[3].id;
      d.examTemplates[0].distribution.org = 2;
    });
    const p = problems(r);
    expect(p).toContain('questions.0.answer: answer nằm ngoài danh sách choices');
    expect(p).toContain('questions.1.topicId: topicId không tồn tại: nope');
    expect(p).toContain('id trùng');
    expect(p).toContain('tổng distribution (7) ≠ count (8)');
  });
  it('accepts only https sources and small data: pictures', () => {
    expect(problems(edit((d) => (d.questions[0].source = 'javascript:alert(1)')))).toContain('source phải là URL https');
    expect(problems(edit((d) => (d.questions[0].image = 'https://x.test/a.png')))).toContain('ảnh phải là data:image');
    const big = 'data:image/png;base64,' + 'A'.repeat(1_500_000);
    expect(problems(edit((d) => (d.questions[0].image = big)))).toContain('ảnh tối đa 1 MB');
  });
  // The sample course pack lives in the Lernhof repo on the owner's laptop, not on the build server.
  const coursePack = `${process.env.HOME}/Lernhof/backend/courses/sap-abap-s4.course.json`;
  it.skipIf(!existsSync(coursePack))('reads a Lernhof course pack as a deck', () => {
    const pack = readFileSync(coursePack, 'utf8');
    const r = parseDeck(pack);
    expect(problems(r)).toBe('');
    if (!r.ok) return;
    expect(r.deck.topics.length).toBe(7);
    expect(r.deck.questions.every((q) => q.type === 'single' || q.type === 'text')).toBe(true);
    expect(r.note).toMatch(/Đã bỏ \d+ flashcard\/code task/);
    // 1.2: each lesson's theory is that module's reading
    expect(r.deck.schemaVersion).toBe(2);
    expect(r.deck.topics.every((t) => t.lesson && t.lesson.keyPoints.length > 0)).toBe(true);
  });
  it('reads Markdown theory as plain sections, the first paragraph as summary', () => {
    const l = lessonOf('## The idea\n\n**ABAP Cloud** keeps code *upgrade-stable*. More text.\n\n- one\n- `two`\n\n## Why\n\nA [clean core](https://x.test) helps.', ['https://help.sap.com/x']);
    expect(l).toEqual({
      summary: 'ABAP Cloud keeps code upgrade-stable. More text.',
      keyPoints: ['The idea: ABAP Cloud keeps code upgrade-stable.', 'Why: A clean core helps.'],
      sections: [
        { heading: 'The idea', body: 'ABAP Cloud keeps code upgrade-stable. More text.\n\n• one\n• two' },
        { heading: 'Why', body: 'A clean core helps.' },
      ],
      sources: ['https://help.sap.com/x'],
    });
    expect(lessonOf('   ', [])).toBeUndefined();
  });
  it('says what is wrong with text that is not JSON', () => {
    expect(problems(parseDeck('hello'))).toMatch(/Không phải JSON hợp lệ/);
  });
});

describe('answers', () => {
  const d = sample();
  const byId = (id: string) => d.questions.find((q) => q.id === id)!;
  it('normalises whitespace and case, never punctuation', () => {
    expect(isRight(byId('tcode-001'), '  migo ')).toBe(true);
    expect(isRight(byId('tcode-001'), 'MIGO.')).toBe(false);
  });
  it('needs exactly the right set for several answers', () => {
    expect(isRight(byId('p2p-001'), [3, 0, 2])).toBe(true);
    expect(isRight(byId('p2p-001'), [0, 2])).toBe(false);
    expect(isRight(byId('p2p-001'), [0, 1, 2, 3])).toBe(false);
  });
});

describe('progress', () => {
  it('keeps one state per question for every mode', () => {
    let p = emptyProgress();
    p = record(p, 'org-001', false);
    expect(statusOf(p.q['org-001'])).toBe('wrong');
    p = record(p, 'org-001', true);
    p = record(p, 'org-001', true);
    expect(p.q['org-001']).toMatchObject({ n: 3, ok: 2, last: 1, streak: 2 });
    p = toggleMark(p, 'org-002');
    const d = sample();
    expect(inScope(d, p, { kind: 'marked' }).map((q) => q.id)).toEqual(['org-002']);
    expect(countsOf(d.questions, p)).toMatchObject({ total: 12, learned: 1, right: 1, wrong: 0, fresh: 11, marked: 1, ready: 1 });
  });
  it('keeps progress by id across a re-import', () => {
    const old = sample();
    const next = structuredClone(old);
    next.deck.version = '2026-11-19.1';
    next.questions = next.questions.filter((q) => q.id !== 'org-004');
    next.questions[0] = { ...next.questions[0], prompt: 'Đã sửa' };
    next.questions.push({ ...next.questions[1], id: 'org-005' });
    expect(mergeSummary(old, next)).toEqual({ from: '2026-11-18.2', to: '2026-11-19.1', added: 1, changed: 1, removed: 1 });
    let p = record(record(emptyProgress(), 'org-001', true), 'org-004', true);
    p = keepProgress(p, next);
    expect(Object.keys(p.q)).toEqual(['org-001']);
  });
});

describe('exams', () => {
  const d = sample();
  const t = templatesOf(d)[0];
  it('draws exactly each topic’s share, the same fixed set every time', () => {
    const ids = drawExam(d, t, fixedSeed(d.deck.id, t.id, 1));
    expect(ids).toHaveLength(8);
    expect(ids.filter((id) => id.startsWith('org')).length).toBe(3);
    expect(ids.filter((id) => id.startsWith('tcode')).length).toBe(2);
    expect(drawExam(d, t, fixedSeed(d.deck.id, t.id, 1))).toEqual(ids);
    expect(new Set(ids).size).toBe(8);
  });
  it('spreads a deck without templates by topic size', () => {
    const plain = { ...d, examTemplates: undefined };
    const def = templatesOf(plain)[0];
    expect(def).toMatchObject({ count: 12, passScore: 10 });
    expect(def).not.toHaveProperty('failOnCriticalWrong');
    expect([...quotas(plain, { ...def, count: 6 }).values()].reduce((a, b) => a + b, 0)).toBe(6);
  });
  // 1.2 (owner, 2026-11-18): "câu điểm liệt" became core knowledge, and the knockout rule went.
  it('counts a wrong core question without failing the exam, also for an old file asking for it', () => {
    const s = startExam(d, t, 1, { instant: false, autoNext: true }, 0);
    for (const id of s.qids) {
      const q = d.questions.find((x) => x.id === id)!;
      s.answers[id] = q.type === 'text' ? q.accept[0] : q.answer;
    }
    expect(scoreExam(d, t, s, 1000)).toMatchObject({ score: 8, passed: true, criticalWrong: 0 });
    const critical = s.qids.find((id) => d.questions.find((x) => x.id === id)!.critical)!;
    const q = d.questions.find((x) => x.id === critical)!;
    s.answers[critical] = q.type === 'single' ? (q.answer + 1) % q.choices.length : 'x';
    expect(scoreExam(d, t, s, 1000)).toMatchObject({ score: 7, passed: true, criticalWrong: 1 });
    expect(scoreExam(d, { ...t, failOnCriticalWrong: true }, s, 1000)).toMatchObject({ passed: true, criticalWrong: 1 });
  });
});

describe('reading and interviews (schema v2)', () => {
  const d = sample();
  it('takes the overview, a lesson per module and the scenarios', () => {
    expect(d.schemaVersion).toBe(2);
    expect(d.overview?.keyPoints.length).toBeGreaterThan(0);
    expect(d.topics.every((t) => t.lesson)).toBe(true);
    expect(d.scenarios).toHaveLength(4);
  });
  it('still imports a v1 deck, and refuses v2 parts in a file that says v1', () => {
    const v1 = edit((x) => {
      x.schemaVersion = 1;
      delete x.overview;
      delete x.scenarios;
      for (const t of x.topics) delete t.lesson;
    });
    expect(problems(v1)).toBe('');
    const p = problems(edit((x) => (x.schemaVersion = 1)));
    expect(p).toContain('overview: overview cần schemaVersion 2');
    expect(p).toContain('scenarios: scenarios cần schemaVersion 2');
    expect(p).toContain('topics.0.lesson: lesson cần schemaVersion 2');
  });
  it('checks lessons and scenarios like everything else', () => {
    const p = problems(
      edit((x) => {
        x.topics[0].lesson.keypoints = ['typo'];
        x.topics[1].lesson.keyPoints = [];
        x.scenarios[0].topicId = 'nope';
        x.scenarios[2].id = x.scenarios[1].id;
        x.scenarios[3].source = 'http://x.test';
      }),
    );
    expect(p).toContain('topics.0.lesson: key lạ keypoints');
    expect(p).toContain('topics.1.lesson.keyPoints: ít nhất 1 ý cốt lõi');
    expect(p).toContain('scenarios.0.topicId: topicId không tồn tại: nope');
    expect(p).toContain('scenarios.2.id: id trùng');
    expect(p).toContain('scenarios.3.source: phải là URL https');
  });
  it('keeps what was read and each scenario’s verdict, by id across a re-import', () => {
    let p = setRead(emptyProgress(), 'org', true, 10);
    p = setRead(p, 'p2p', true, 11);
    p = setRead(p, 'p2p', false, 12);
    expect([isRead(p, 'org'), isRead(p, 'p2p')]).toEqual([true, false]);
    expect(readCounts(d, p)).toEqual({ read: 1, total: 3 });
    p = rateScenario(rateScenario(p, 'p2p-s01', false, 20), 'p2p-s01', true, 30);
    expect(p.s?.['p2p-s01']).toEqual({ n: 2, ok: 1, last: 1, at: 30 });
    expect(scenarioStatus(p.s?.['p2p-s01'])).toBe('passed');
    p = rateScenario(p, 'org-s01', false, 40);
    const next = structuredClone(d);
    next.deck.version = '2026-11-19.1';
    next.topics = next.topics.filter((t) => t.id !== 'org');
    next.questions = next.questions.filter((q) => q.topicId !== 'org');
    next.scenarios = next.scenarios!.filter((x) => x.topicId !== 'org').map((x) => (x.id === 'p2p-s02' ? { ...x, question: 'Đã sửa' } : x));
    expect(mergeSummary(d, next)).toMatchObject({ added: 0, changed: 1, removed: 5 });
    const kept = keepProgress(p, next);
    expect(Object.keys(kept.r ?? {})).toEqual(['p2p']);
    expect(Object.keys(kept.s ?? {})).toEqual(['p2p-s01']);
    expect(keepProgress(emptyProgress(), next)).toEqual(emptyProgress());
  });
  it('asks a mock interview’s not-yet-passed scenarios first', () => {
    let p = emptyProgress();
    for (const id of ['org-s01', 'p2p-s01']) p = rateScenario(p, id, true);
    const picked = pickMock(d.scenarios!, p, 3, 7);
    expect(picked).toHaveLength(3);
    expect(picked.slice(0, 2).sort()).toEqual(['p2p-s02', 'tcode-s01']);
    expect(pickMock(d.scenarios!, p, 3, 7)).toEqual(picked);
  });
});
