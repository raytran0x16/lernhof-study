import type { Deck } from '../../deck/schema';
import { templatesOf } from '../../engine/exam';
import { countsOf, inScope, isRead, learnable, percent, readCounts, scenarioStatus } from '../../engine/progress';
import { useI18n } from '../../i18n';
import { useData } from '../../store/app-data';
import { Bar, DeckTabs, Ring, TopBar } from '../parts';
import { go } from '../router';
import { setLabel, templateTitle } from './exam';

// Kết quả: learning and exams in numbers, each with a formula one can check.
export function Stats({ deck }: { deck: Deck }) {
  const data = useData();
  const { t: tx, locale } = useI18n();
  const id = deck.deck.id;
  const p = data.progress(id);
  const c = countsOf(deck.questions, p);
  const templates = templatesOf(deck);
  const fixedTotal = templates.reduce((s, t) => s + (t.fixedSets ?? 0), 0);
  const fixed = new Set(p.exams.filter((a) => a.set !== null).map((a) => `${a.templateId}|${a.set}`));
  const fixedPassed = new Set(p.exams.filter((a) => a.set !== null && a.passed).map((a) => `${a.templateId}|${a.set}`));
  const random = p.exams.filter((a) => a.set === null);
  const titles = new Map(templates.map((t) => [t.id, templateTitle(t)]));
  const reading = readCounts(deck, p);
  const scenarios = deck.scenarios ?? [];
  const sc = { passed: 0, failed: 0 };
  for (const x of scenarios) {
    const st = scenarioStatus(p.s?.[x.id]);
    if (st !== 'new') sc[st]++;
  }
  return (
    <div className="screen with-tabs">
      <TopBar title={tx('stats.title')} sub={deck.deck.title} backTo={`/d/${id}`} />
      <main className="content">
        <section className="card rings">
          <Ring value={percent(c.ready, c.total)} label={tx('stats.ready')} tone="right" />
          <Ring value={percent(c.learned, c.total)} label={tx('stats.learned')} tone="accent" />
        </section>
        <p className="muted small">{tx('stats.readyNote', { ready: c.ready, total: c.total })}</p>

        {reading.total > 0 && (
          <section className="card">
            <h2>{tx('stats.lessons')}</h2>
            <ul className="facts row">
              <li>
                <strong>{reading.total}</strong>
                {tx('stats.lessonsTotal')}
              </li>
              <li>
                <strong className="ok-text">{reading.read}</strong>
                {tx('stats.lessonsDone')}
              </li>
              <li>
                <strong>{reading.total - reading.read}</strong>
                {tx('stats.lessonsLeft')}
              </li>
            </ul>
            <ul className="topic-bars">
              {deck.topics.filter(learnable).map((t) => (
                <li key={t.id} className="read-row">
                  <span>{t.title}</span>
                  <span className={`pill ${isRead(p, t.id) ? 'ok' : 'soft'}`}>{isRead(p, t.id) ? tx('learn.done') : tx('learn.notStarted')}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="card">
          <h2>{tx('stats.questions')}</h2>
          <ul className="facts row">
            <li>
              <strong>{c.total}</strong>
              {tx('stats.qTotal')}
            </li>
            <li>
              <strong>{c.learned}</strong>
              {tx('stats.qDone')}
            </li>
            <li>
              <strong className="ok-text">{c.right}</strong>
              {tx('stats.qRight')}
            </li>
            <li>
              <strong className="ko-text">{c.wrong}</strong>
              {tx('stats.qWrong')}
            </li>
          </ul>
          <ul className="topic-bars">
            {deck.topics.filter((t) => deck.questions.some((q) => q.topicId === t.id)).map((t) => {
              const tc = countsOf(inScope(deck, p, { kind: 'topic', topicId: t.id }), p);
              return (
                <li key={t.id}>
                  <span>{t.title}</span>
                  <Bar c={tc} thin />
                </li>
              );
            })}
          </ul>
        </section>

        {scenarios.length > 0 && (
          <section className="card">
            <h2>{tx('stats.iv')}</h2>
            <ul className="facts row">
              <li>
                <strong>{scenarios.length}</strong>
                {tx('stats.ivTotal')}
              </li>
              <li>
                <strong className="ok-text">{sc.passed}</strong>
                {tx('stats.ivPassed')}
              </li>
              <li>
                <strong className="ko-text">{sc.failed}</strong>
                {tx('stats.ivFailed')}
              </li>
              <li>
                <strong>{scenarios.length - sc.passed - sc.failed}</strong>
                {tx('stats.ivNew')}
              </li>
            </ul>
            <p className="muted small">{tx('stats.ivNote')}</p>
          </section>
        )}

        <section className="card">
          <h2>{tx('stats.exams')}</h2>
          <ul className="facts row">
            <li>
              <strong>{fixedTotal}</strong>
              {tx('stats.fixed')}
            </li>
            <li>
              <strong>{fixed.size}</strong>
              {tx('stats.taken')}
            </li>
            <li>
              <strong className="ok-text">{fixedPassed.size}</strong>
              {tx('stats.passed')}
            </li>
            <li>
              <strong>
                {random.filter((a) => a.passed).length}/{random.length}
              </strong>
              {tx('stats.randomPassed')}
            </li>
          </ul>
          {p.exams.length > 0 && (
            <ul className="attempts">
              {p.exams.slice(0, 20).map((a) => (
                <li key={a.id}>
                  <button type="button" className="attempt" onClick={() => go(`/d/${id}/r/${a.id}`)}>
                    <span className={`pill ${a.passed ? 'ok' : 'ko'}`}>{a.passed ? tx('stats.pass') : tx('stats.fail')}</span>
                    <span className="attempt-text">
                      {titles.get(a.templateId) ?? a.templateId} · {setLabel(a.set)}
                      <small>{new Date(a.at).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}</small>
                    </span>
                    <strong>
                      {a.score}/{a.count}
                    </strong>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <DeckTabs id={id} here="stats" />
    </div>
  );
}
