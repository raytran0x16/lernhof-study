import type { Deck } from '../../deck/schema';
import { templatesOf } from '../../engine/exam';
import { countsOf, inScope, percent } from '../../engine/progress';
import { useData } from '../../store/app-data';
import { Bar, DeckTabs, Ring, TopBar } from '../parts';
import { go } from '../router';
import { setLabel } from './exam';

// Kết quả: learning and exams in numbers, each with a formula one can check.
export function Stats({ deck }: { deck: Deck }) {
  const data = useData();
  const id = deck.deck.id;
  const p = data.progress(id);
  const c = countsOf(deck.questions, p);
  const templates = templatesOf(deck);
  const fixedTotal = templates.reduce((s, t) => s + (t.fixedSets ?? 0), 0);
  const fixed = new Set(p.exams.filter((a) => a.set !== null).map((a) => `${a.templateId}|${a.set}`));
  const fixedPassed = new Set(p.exams.filter((a) => a.set !== null && a.passed).map((a) => `${a.templateId}|${a.set}`));
  const random = p.exams.filter((a) => a.set === null);
  const titles = new Map(templates.map((t) => [t.id, t.title]));
  return (
    <div className="screen with-tabs">
      <TopBar title="Kết quả" sub={deck.deck.title} backTo={`/d/${id}`} />
      <main className="content">
        <section className="card rings">
          <Ring value={percent(c.ready, c.total)} label="Sẵn sàng" tone="right" />
          <Ring value={percent(c.learned, c.total)} label="Đã học" tone="accent" />
        </section>
        <p className="muted small">“Sẵn sàng” = số câu bạn đã trả lời đúng 2 lần liên tiếp gần nhất ({c.ready}/{c.total}).</p>

        <section className="card">
          <h2>Kết quả học</h2>
          <ul className="facts row">
            <li>
              <strong>{c.total}</strong>tổng số câu
            </li>
            <li>
              <strong>{c.learned}</strong>đã học
            </li>
            <li>
              <strong className="ok-text">{c.right}</strong>đúng
            </li>
            <li>
              <strong className="ko-text">{c.wrong}</strong>sai
            </li>
          </ul>
          <ul className="topic-bars">
            {deck.topics.map((t) => {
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

        <section className="card">
          <h2>Kết quả thi</h2>
          <ul className="facts row">
            <li>
              <strong>{fixedTotal}</strong>đề cố định
            </li>
            <li>
              <strong>{fixed.size}</strong>đã thi
            </li>
            <li>
              <strong className="ok-text">{fixedPassed.size}</strong>đã đạt
            </li>
            <li>
              <strong>
                {random.filter((a) => a.passed).length}/{random.length}
              </strong>
              đề ngẫu nhiên đạt
            </li>
          </ul>
          {p.exams.length > 0 && (
            <ul className="attempts">
              {p.exams.slice(0, 20).map((a) => (
                <li key={a.id}>
                  <button type="button" className="attempt" onClick={() => go(`/d/${id}/r/${a.id}`)}>
                    <span className={`pill ${a.passed ? 'ok' : 'ko'}`}>{a.passed ? 'Đạt' : 'Trượt'}</span>
                    <span className="attempt-text">
                      {titles.get(a.templateId) ?? a.templateId} · {setLabel(a.set)}
                      <small>{new Date(a.at).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</small>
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
