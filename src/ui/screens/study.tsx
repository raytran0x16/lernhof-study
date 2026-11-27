import { useState } from 'react';
import type { Deck } from '../../deck/schema';
import { type Answer, isRight } from '../../engine/answer';
import { applyFilter, type Filter, inScope, record, toggleMark } from '../../engine/progress';
import { useI18n } from '../../i18n';
import { useData } from '../../store/app-data';
import { Empty, Icon, TopBar } from '../parts';
import { QuestionView } from '../question';
import { back } from '../router';
import { scopeOf, scopeTitle, study } from './deck';

// Học: one question at a time, checked at once with its explanation; every answer goes into the
// question's shared state. The list is fixed when the round starts, so answering a "wrong" question
// right does not pull it away from under the finger.
export function Study({ deck, scopeToken, filter, start }: { deck: Deck; scopeToken: string; filter: Filter; start: number }) {
  const data = useData();
  const { t } = useI18n();
  const id = deck.deck.id;
  const p = data.progress(id);
  const scope = scopeOf(scopeToken);
  const [list] = useState(() => applyFilter(inScope(deck, p, scope), p, filter).map((q) => q.id));
  const [index, setIndex] = useState(() => Math.min(Math.max(0, start), Math.max(0, list.length - 1)));
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [grid, setGrid] = useState(false);
  const byId = new Map(deck.questions.map((q) => [q.id, q]));
  const pos = new Map(deck.questions.map((q, i) => [q.id, i + 1]));
  const done = index >= list.length;

  const home = `/d/${id}`;
  if (!list.length)
    return (
      <div className="screen">
        <TopBar title={scopeTitle(deck, scope)} backTo={home} />
        <Empty>{t('study.none')}</Empty>
      </div>
    );

  if (done) {
    const given = list.filter((q) => answers[q] !== undefined);
    const right = given.filter((q) => isRight(byId.get(q)!, answers[q])).length;
    return (
      <div className="screen">
        <TopBar title={t('study.doneTitle')} sub={scopeTitle(deck, scope)} backTo={home} />
        <main className="content">
          <section className="card hero center">
            <p className="big">
              {right}
              <small>
                /{given.length} {t('study.right')}
              </small>
            </p>
            <p className="muted">{t('study.doneHint')}</p>
          </section>
          {given.length > right && (
            <button type="button" className="btn primary block" onClick={() => study(id, { kind: 'wrong' })}>
              {t('study.retryWrong')}
            </button>
          )}
          <button type="button" className="btn block" onClick={() => back(home)}>
            {t('common.done')}
          </button>
        </main>
      </div>
    );
  }

  const qid = list[index];
  const q = byId.get(qid)!;
  const answered = answers[qid] !== undefined;
  return (
    <div className="screen">
      <TopBar
        title={scopeTitle(deck, scope)}
        sub={`${index + 1} / ${list.length}`}
        backTo={home}
        right={
          <button type="button" className="icon-btn" aria-label={t('study.list')} aria-pressed={grid} onClick={() => setGrid((g) => !g)}>
            <Icon name="grid" />
          </button>
        }
      />
      <main className="content">
        {grid && (
          <div className="cells compact">
            {list.map((x, i) => (
              <button
                key={x}
                type="button"
                className={`cell ${answers[x] === undefined ? '' : isRight(byId.get(x)!, answers[x]) ? 'right' : 'wrong'}${i === index ? ' current' : ''}`}
                onClick={() => {
                  setIndex(i);
                  setGrid(false);
                }}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
        <QuestionView
          key={qid}
          q={q}
          number={pos.get(qid)!}
          answer={answers[qid]}
          reveal={answered}
          commit="confirm"
          onAnswer={(a) => {
            setAnswers((m) => ({ ...m, [qid]: a }));
            data.setProgress(id, (pr) => record(pr, qid, isRight(q, a)));
          }}
          marked={!!p.q[qid]?.mark}
          onMark={() => data.setProgress(id, (pr) => toggleMark(pr, qid))}
        />
      </main>
      <nav className="pager">
        <button type="button" className="btn" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
          <Icon name="back" /> {t('study.prev')}
        </button>
        <button type="button" className={`btn ${answered ? 'primary' : ''}`} onClick={() => setIndex((i) => i + 1)}>
          {index === list.length - 1 ? t('study.finish') : answered ? t('study.next') : t('study.skip')} <Icon name="next" />
        </button>
      </nav>
    </div>
  );
}
