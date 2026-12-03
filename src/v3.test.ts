import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { baseLang, contentLangs, localize } from './deck/localize';
import { parseDeck } from './deck/parse';
import { Deck, LANGS } from './deck/schema';
import { groupsOf, lessonPath, nextLesson, placeOf } from './engine/course';
import { emptyProgress, readCounts, setRead } from './engine/progress';
import { tr } from './i18n';
import { STRINGS } from './i18n/strings';

// 1.3: schema v3 (chapters, lessons in steps, translations), the deck read as a course, and the
// app's three languages.

const raw = readFileSync(new URL('../samples/sap-odata.deck.json', import.meta.url), 'utf8');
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

describe('schema v3', () => {
  it('takes the GenDeck v3 sample: chapters, lessons in steps, a planned lesson', () => {
    const d = sample();
    expect(d.schemaVersion).toBe(3);
    expect(d.chapters?.map((c) => c.id)).toEqual(['odata']);
    expect(d.topics.filter((t) => t.visual)).toHaveLength(2);
    expect(d.topics.find((t) => t.id === 'rap-service')?.visual).toBeUndefined();
  });
  it('refuses the v3 parts in a v2 file', () => {
    const p = problems(edit((d) => (d.schemaVersion = 2)));
    expect(p).toMatch(/chapters cần schemaVersion 3/);
    expect(p).toMatch(/translations cần schemaVersion 3/);
    expect(p).toMatch(/visual cần schemaVersion 3/);
  });
  it('refuses a lesson whose chapter does not exist', () => {
    expect(problems(edit((d) => (d.topics[0].chapterId = 'nope')))).toMatch(/chapter không tồn tại: nope/);
  });
  it('refuses a packet sent along a link that is not shown', () => {
    const p = problems(
      edit((d) => {
        const s = d.topics[0].visual.steps[1];
        s.scene.show = s.scene.show.filter((x: string) => x !== 'gw-be');
      }),
    );
    expect(p).toMatch(/gw→be không có link đang hiện/);
  });
  it('refuses a step list that does not end on a recap', () => {
    expect(problems(edit((d) => (d.topics[0].visual.steps.at(-1).kind = 'concept')))).toMatch(/bước cuối phải là recap/);
  });
  it('refuses a translation whose choices do not line up with the answers', () => {
    const p = problems(edit((d) => d.translations.en.questions['odata-read-002'].choices.pop()));
    expect(p).toMatch(/cần đúng 4 phần tử như bản gốc/);
  });
  it('refuses a translation of a question the deck does not have', () => {
    expect(problems(edit((d) => (d.translations.de.questions['ghost'] = { prompt: 'x' })))).toMatch(/id không có trong bộ đề/);
  });
});

describe('objects people can tap (2026-11-30)', () => {
  const withAbout = (d: any) => {
    const t = d.topics.find((x: any) => x.visual);
    const e = t.visual.entities[0];
    e.icon = 'webhook';
    e.about = 'Vai trò của object trong bài.';
    const st = t.visual.steps.find((s: any) => s.scene.flows?.length);
    st.scene.flows = st.scene.flows.map((f: any) => ({ ...f, about: 'Gói dữ liệu này là gì.' }));
    const lang = Object.keys(d.translations ?? {})[0];
    if (lang) {
      const vt = (d.translations[lang].topics[t.id].visual ??= {});
      vt.entities = { ...vt.entities, [e.id]: { ...(vt.entities?.[e.id] ?? {}), about: 'Role of the object.' } };
      vt.steps = { ...vt.steps, [st.id]: { ...(vt.steps?.[st.id] ?? {}), flowsAbout: st.scene.flows.map(() => 'What this packet is.') } };
    }
    return { t, e, st, lang };
  };
  it('takes an icon and an about on a thing, and an about on a packet', () => {
    let at: any;
    const r = edit((d) => void (at = withAbout(d)));
    expect(problems(r)).toBe('');
    if (!r.ok) return;
    const v = r.deck.topics.find((x) => x.id === at.t.id)!.visual!;
    expect(v.entities[0].icon).toBe('webhook');
    expect(v.entities[0].about).toBe('Vai trò của object trong bài.');
    if (at.lang) {
      const l = localize(r.deck, at.lang).topics.find((x) => x.id === at.t.id)!.visual!;
      expect(l.entities[0].about).toBe('Role of the object.');
      expect(l.steps.find((s) => s.id === at.st.id)!.scene.flows![0].about).toBe('What this packet is.');
    }
  });
  it('refuses an icon it does not know', () => {
    const r = edit((d) => void (d.topics.find((x: any) => x.visual).visual.entities[0].icon = 'rocket'));
    expect(problems(r)).toMatch(/icon/);
  });
});

describe('localize', () => {
  it('knows the languages a deck can be read in, its own first', () => {
    const d = sample();
    expect(baseLang(d)).toBe('vi');
    expect(contentLangs(d)).toEqual(['vi', 'en', 'de']);
  });
  it('lays a translation over the deck and keeps every id, answer and number', () => {
    const d = sample();
    for (const lang of ['en', 'de'] as const) {
      const l = localize(d, lang);
      expect(l.deck.language).toBe(lang);
      expect(l.deck.title).not.toBe(d.deck.title);
      expect(l.topics.map((t) => t.id)).toEqual(d.topics.map((t) => t.id));
      expect(l.questions.map((q) => [q.id, q.type === 'text' ? q.accept : q.answer])).toEqual(
        d.questions.map((q) => [q.id, q.type === 'text' ? q.accept : q.answer]),
      );
      const v = l.topics[0].visual!;
      const v0 = d.topics[0].visual!;
      expect(v.steps.map((s) => [s.id, s.scene.show])).toEqual(v0.steps.map((s) => [s.id, s.scene.show]));
      expect(v.steps[0].title).not.toBe(v0.steps[0].title);
      // the translated deck is itself a valid deck
      const again = Deck.safeParse({ ...l, translations: undefined });
      expect(again.success).toBe(true);
    }
  });
  it('gives the same object back for the deck’s own language, and the same copy every time', () => {
    const d = sample();
    expect(localize(d, 'vi')).toBe(d);
    expect(localize(d, 'en')).toBe(localize(d, 'en'));
  });
  it('leaves a deck without that translation as it is', () => {
    const d = sample();
    const bare = { ...d, translations: { en: d.translations!.en } };
    expect(localize(bare, 'de')).toBe(bare);
  });
});

describe('course', () => {
  it('reads the deck as chapters of lessons, the planned one last and skipped by "next"', () => {
    const d = sample();
    const g = groupsOf(d);
    expect(g).toHaveLength(1);
    expect(g[0].topics.map((t) => t.id)).toEqual(['odata-read', 'odata-write', 'rap-service']);
    expect(nextLesson(d, 'odata-read')?.id).toBe('odata-write');
    expect(nextLesson(d, 'odata-write')).toBeUndefined();
    expect(placeOf(d, 'odata-write')).toMatchObject({ index: 2, count: 3 });
    expect(lessonPath('sap-odata', d.topics[0])).toBe('/d/sap-odata/l/odata-read');
    expect(lessonPath('sap-odata', d.topics[2])).toBe('/d/sap-odata/t/rap-service');
  });
  it('counts lessons in steps as lessons to learn, not the planned one', () => {
    const d = sample();
    expect(readCounts(d, emptyProgress())).toEqual({ read: 0, total: 2 });
    expect(readCounts(d, setRead(emptyProgress(), 'odata-read', true))).toEqual({ read: 1, total: 2 });
  });
});

describe('i18n', () => {
  it('has every text in all three languages, none empty', () => {
    const keys = Object.keys(STRINGS.vi);
    for (const lang of LANGS) {
      expect(Object.keys(STRINGS[lang]).sort()).toEqual([...keys].sort());
      for (const k of keys) {
        const e = STRINGS[lang][k as keyof typeof STRINGS.vi];
        for (const s of typeof e === 'string' ? [e] : [e.one, e.other]) expect(s.trim(), `${lang} ${k}`).not.toBe('');
      }
    }
  });
  it('uses the same placeholders in every language', () => {
    const marks = (e: unknown) => [...JSON.stringify(e).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const k of Object.keys(STRINGS.vi) as (keyof typeof STRINGS.vi)[]) {
      const want = [...new Set(marks(STRINGS.vi[k]))];
      for (const lang of ['en', 'de'] as const) expect([...new Set(marks(STRINGS[lang][k]))], `${lang} ${k}`).toEqual(want);
    }
  });
  it('fills in numbers and picks the singular or plural', () => {
    expect(tr('deck.chapters', { n: 1 }, 'en')).toBe('1 chapter');
    expect(tr('deck.chapters', { n: 3 }, 'en')).toBe('3 chapters');
    expect(tr('learn.progress', { read: 2, total: 5 }, 'de')).toBe('2 von 5 Lektionen abgeschlossen');
    expect(tr('exam.defaultTitle', { n: 30 }, 'vi')).toBe('Thi thử 30 câu');
  });
});
