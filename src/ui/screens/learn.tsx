import type { Deck, Lesson, Topic } from '../../deck/schema';
import { groupsOf, lessonPath, nextLesson, placeOf } from '../../engine/course';
import { countsOf, hasCore, inScope, isRead, learnable, percent, readCounts, type Scope, scenarioStatus, setRead, statusOf } from '../../engine/progress';
import { useI18n } from '../../i18n';
import { useData } from '../../store/app-data';
import { Bar, DeckTabs, Empty, Icon, Ring, TopBar } from '../parts';
import { go } from '../router';
import { Rich } from '../visual/rich';
import { study } from './deck';

// Học. Since 1.3 (owner, 2026-11-28: "learning is now the whole GenDeck part") a deck is a course:
// chapters, each with its lessons; a lesson in steps opens the visual lesson (lesson.tsx), a lesson
// to read opens its reading, a lesson still planned says how to build it. A v1/v2 deck is one
// unnamed chapter of readings, as before.

export function Learn({ deck }: { deck: Deck }) {
  const data = useData();
  const { t } = useI18n();
  const id = deck.deck.id;
  const p = data.progress(id);
  const reading = readCounts(deck, p);
  const groups = groupsOf(deck);
  return (
    <div className="screen with-tabs">
      <TopBar title={t('learn.title')} sub={deck.deck.title} backTo={`/d/${id}`} />
      <main className="content">
        {deck.overview && (
          <button type="button" className="lead-card" onClick={() => go(`/d/${id}/overview`)}>
            <span className="lead-kicker">
              <Icon name="eye" /> {t('learn.overview')}
            </span>
            <span className="clamp-3">{deck.overview.summary}</span>
            <span className="lead-go">
              {t('learn.readOverview')} <Icon name="next" />
            </span>
          </button>
        )}
        {hasCore(deck) && (
          <button type="button" className="banner info" onClick={() => go(`/d/${id}/core`)}>
            <Icon name="core" />
            <span>
              <strong>{t('learn.core')}</strong>
              <small>{t('learn.coreSub')}</small>
            </span>
            <span className="banner-go">{t('learn.revise')}</span>
          </button>
        )}
        {reading.total > 0 && (
          <div className="course-progress">
            <span>{t('learn.progress', { read: reading.read, total: reading.total })}</span>
            <span className="meter" style={{ ['--v' as string]: `${percent(reading.read, reading.total)}%` }} />
          </div>
        )}
        {groups.map((g, gi) => (
          <section key={g.chapter?.id ?? '~'} className="chapter">
            {(g.chapter || groups.length > 1) && (
              <header className="chapter-head">
                <span className="chapter-no">{g.chapter ? t('learn.chapter', { n: gi + 1 }) : t('learn.other')}</span>
                {g.chapter && <h2>{g.chapter.title}</h2>}
                {g.chapter?.summary && <p className="muted">{g.chapter.summary}</p>}
              </header>
            )}
            <ol className="module-list">
              {g.topics.map((tp, i) => (
                <li key={tp.id}>
                  <LessonRow deck={deck} topic={tp} n={i + 1} />
                </li>
              ))}
            </ol>
          </section>
        ))}
      </main>
      <DeckTabs id={id} here="learn" />
    </div>
  );
}

function LessonRow({ deck, topic: tp, n }: { deck: Deck; topic: Topic; n: number }) {
  const data = useData();
  const { t } = useI18n();
  const id = deck.deck.id;
  const p = data.progress(id);
  const qs = inScope(deck, p, { kind: 'topic', topicId: tp.id });
  const c = countsOf(qs, p);
  const scenarios = (deck.scenarios ?? []).filter((x) => x.topicId === tp.id).length;
  const read = isRead(p, tp.id);
  const planned = !learnable(tp);
  const steps = tp.visual?.steps.length ?? 0;
  const at = tp.visual ? data.lessonStep(id, tp.id) : -1;
  const status = planned
    ? { cls: 'soft', text: t('learn.planned') }
    : read
      ? { cls: 'ok', text: t('learn.done') }
      : at >= 0
        ? { cls: 'accent', text: t('learn.inProgress', { i: at + 1, n: steps }) }
        : { cls: 'soft', text: tp.visual ? t('learn.notStarted') : t('learn.reading') };
  return (
    <button type="button" className={`module-row${planned ? ' planned' : ''}`} onClick={() => go(lessonPath(id, tp))}>
      <span className={`module-no${read ? ' done' : ''}`}>{read ? <Icon name="check" /> : n}</span>
      <span className="module-body">
        <strong>{tp.title}</strong>
        {(tp.description ?? tp.lesson?.summary) && <span className="clamp-2 muted">{tp.description ?? tp.lesson?.summary}</span>}
        <span className="topic-meta">
          <span className={`pill ${status.cls}`}>{status.text}</span>
          {steps > 0 && <span>{t('learn.steps', { n: steps })}</span>}
          {tp.visual?.minutes && <span>{t('learn.minutes', { n: tp.visual.minutes })}</span>}
          {qs.length > 0 && <span>{t('deck.correct', { right: c.right, total: c.total })}</span>}
          {scenarios > 0 && <span>{t('learn.scenarios', { n: scenarios })}</span>}
        </span>
        {tp.visual && at >= 0 && !read && <span className="meter" style={{ ['--v' as string]: `${percent(at + 1, steps)}%` }} />}
      </span>
    </button>
  );
}

// A lesson to read (v2), its questions on a second view; a planned lesson (v3) says how to build it.
export function ModulePage({ deck, topic, view }: { deck: Deck; topic: string; view: string | null }) {
  const { t } = useI18n();
  const id = deck.deck.id;
  const tp = deck.topics.find((x) => x.id === topic);
  if (!tp)
    return (
      <div className="screen">
        <TopBar title={t('learn.noLesson')} backTo={`/d/${id}/topics`} />
        <Empty>{t('learn.noLessonBody')}</Empty>
      </div>
    );
  const place = placeOf(deck, tp.id);
  const sub = [place.chapter?.title, t('learn.lessonOf', { i: place.index, n: place.count })].filter(Boolean).join(' · ');
  const nQuestions = deck.questions.filter((q) => q.topicId === tp.id).length;
  if (!learnable(tp) && !nQuestions)
    return (
      <div className="screen">
        <TopBar title={tp.title} sub={sub} backTo={`/d/${id}/topics`} />
        <main className="content">
          {tp.description && <p className="lead">{tp.description}</p>}
          <section className="card planned-card">
            <h2>{t('learn.plannedTitle')}</h2>
            <p className="muted">{t('learn.plannedBody')}</p>
          </section>
        </main>
      </div>
    );
  const practice = !tp.lesson || view === 'practice';
  const here = `/d/${id}/t/${tp.id}`;
  return (
    <div className="screen">
      <TopBar title={tp.title} sub={sub} backTo={tp.visual ? `/d/${id}/l/${tp.id}` : `/d/${id}/topics`} />
      <main className="content">
        {tp.lesson && (
          <div className="segmented" role="radiogroup" aria-label={t('learn.partsAria')}>
            <button type="button" role="radio" aria-checked={!practice} onClick={() => go(here, { replace: true })}>
              {t('learn.readTab')}
            </button>
            <button type="button" role="radio" aria-checked={practice} onClick={() => go(`${here}?v=practice`, { replace: true })}>
              {t('learn.practiceTab', { n: nQuestions })}
            </button>
          </div>
        )}
        {practice ? (
          <Practice deck={deck} scope={{ kind: 'topic', topicId: tp.id }} description={tp.description} />
        ) : (
          <Reading deck={deck} topic={tp} lesson={tp.lesson!} />
        )}
      </main>
    </div>
  );
}

function Reading({ deck, topic: tp, lesson }: { deck: Deck; topic: Topic; lesson: Lesson }) {
  const data = useData();
  const { t } = useI18n();
  const id = deck.deck.id;
  const read = isRead(data.progress(id), tp.id);
  const next = nextLesson(deck, tp.id);
  const nQuestions = deck.questions.filter((q) => q.topicId === tp.id).length;
  const nScenarios = (deck.scenarios ?? []).filter((x) => x.topicId === tp.id).length;
  return (
    <>
      <p className="lead">{lesson.summary}</p>
      <section className="card core-card">
        <h2>
          <Icon name="core" /> {t('learn.core')}
        </h2>
        <KeyPoints points={lesson.keyPoints} />
      </section>
      {lesson.sections?.map((s, i) => (
        <section key={i} className="reading">
          <h2>{s.heading}</h2>
          <p>{s.body}</p>
        </section>
      ))}
      <TermsAndSources lesson={lesson} />
      <button
        type="button"
        className={`btn block big-btn ${read ? '' : 'primary'}`}
        aria-pressed={read}
        onClick={() => data.setProgress(id, (p) => setRead(p, tp.id, !read))}
      >
        <Icon name="check" /> {read ? t('learn.markUnread') : t('learn.markRead')}
      </button>
      <div className="row-btns">
        <button type="button" className="btn" disabled={!nQuestions} onClick={() => go(`/d/${id}/t/${tp.id}?v=practice`, { replace: true })}>
          {t('learn.practiceN', { n: nQuestions })}
        </button>
        <button type="button" className="btn" disabled={!nScenarios} onClick={() => go(`/d/${id}/interview?t=${tp.id}`)}>
          {t('learn.scenariosN', { n: nScenarios })}
        </button>
      </div>
      {next && (
        <button type="button" className="next-module" onClick={() => go(lessonPath(id, next), { replace: true })}>
          <small>{t('learn.nextLesson')}</small>
          <strong>{next.title}</strong>
          <Icon name="next" />
        </button>
      )}
    </>
  );
}

export function KeyPoints({ points }: { points: string[] }) {
  return (
    <ol className="key-points">
      {points.map((k, i) => (
        <li key={i}>
          <Rich text={k} />
        </li>
      ))}
    </ol>
  );
}

// Terms and official sources of a lesson, in one section the learner opens or closes (owner,
// 2026-11-30: "one section, expandable"). Closed at first, so the lesson itself stays in view.
export function TermsAndSources({ lesson }: { lesson: Lesson }) {
  const { t } = useI18n();
  const terms = lesson.terms ?? [];
  const safe = (lesson.sources ?? []).filter((u) => u.startsWith('https://'));
  if (!terms.length && !safe.length) return null;
  const count = [terms.length ? t('learn.termsN', { n: terms.length }) : null, safe.length ? t('learn.sourcesN', { n: safe.length }) : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <details className="card fold">
      <summary>
        <span>{t('learn.termsSources')}</span>
        <small>{count}</small>
      </summary>
      {terms.length > 0 && (
        <dl className="terms">
          {terms.map((x, i) => (
            <div key={i}>
              <dt>{x.term}</dt>
              <dd>{x.meaning}</dd>
            </div>
          ))}
        </dl>
      )}
      {safe.length > 0 && (
        <section className="sources">
          <h3 className="mini">{t('learn.sources')}</h3>
          {safe.map((u) => (
            <a key={u} className="source" href={u} target="_blank" rel="noopener noreferrer">
              <Icon name="link" /> <span>{new URL(u).hostname}</span>
              <small>{new URL(u).pathname.replace(/\/$/, '').split('/').filter(Boolean).slice(-2).join(' / ')}</small>
            </a>
          ))}
        </section>
      )}
    </details>
  );
}

// A scope's questions: two rings, the three filters with their counts, every question as a square.
export function Practice({ deck, scope, description }: { deck: Deck; scope: Scope; description?: string }) {
  const data = useData();
  const { t } = useI18n();
  const id = deck.deck.id;
  const p = data.progress(id);
  const qs = inScope(deck, p, scope);
  const c = countsOf(qs, p);
  const pos = new Map(deck.questions.map((q, i) => [q.id, i + 1]));
  if (!qs.length) return <Empty>{t('learn.noQuestions')}</Empty>;
  return (
    <>
      <section className="card rings">
        <Ring value={percent(c.learned, c.total)} label={t('learn.attempted')} tone="accent" />
        <Ring value={percent(c.right, c.total)} label={t('learn.answeredRight')} tone="right" />
      </section>
      {description && <p className="muted">{description}</p>}
      <div className="filters">
        {(
          [
            ['all', t('learn.filterAll'), c.total],
            ['new', t('learn.filterNew'), c.fresh],
            ['wrong', t('learn.filterWrong'), c.wrong],
          ] as const
        ).map(([f, label, n]) => (
          <button key={f} type="button" className="filter" disabled={!n} onClick={() => study(id, scope, f)}>
            <strong>{n}</strong>
            {label}
          </button>
        ))}
      </div>
      <button type="button" className="btn primary block" onClick={() => study(id, scope, c.fresh ? 'new' : 'all')}>
        <Icon name="play" /> {t('learn.startPractice')}
      </button>
      <h2 className="section">{t('learn.questionsHeading')}</h2>
      <div className="cells">
        {qs.map((q, i) => (
          <button
            key={q.id}
            type="button"
            className={`cell ${statusOf(p.q[q.id])}`}
            onClick={() => study(id, scope, 'all', i)}
            aria-label={t('learn.cell', { n: pos.get(q.id)! })}
          >
            {pos.get(q.id)}
            {p.q[q.id]?.mark && <i className="dot" />}
          </button>
        ))}
      </div>
    </>
  );
}

// The core of the whole course: the overview, then each lesson in one line, to open it.
export function OverviewPage({ deck }: { deck: Deck }) {
  const data = useData();
  const { t } = useI18n();
  const id = deck.deck.id;
  const p = data.progress(id);
  if (!deck.overview)
    return (
      <div className="screen">
        <TopBar title={t('overview.title')} backTo={`/d/${id}/topics`} />
        <Empty>{t('overview.none')}</Empty>
      </div>
    );
  return (
    <div className="screen">
      <TopBar title={t('overview.title')} sub={deck.deck.title} backTo={`/d/${id}/topics`} />
      <main className="content">
        <p className="lead">{deck.overview.summary}</p>
        <section className="card core-card">
          <h2>
            <Icon name="core" /> {t('overview.keyPoints')}
          </h2>
          <KeyPoints points={deck.overview.keyPoints} />
        </section>
        <h2 className="section">{t('overview.lessons')}</h2>
        <ol className="module-list">
          {groupsOf(deck)
            .flatMap((g) => g.topics)
            .map((tp, i) => (
              <li key={tp.id}>
                <button type="button" className={`module-row${learnable(tp) ? '' : ' planned'}`} onClick={() => go(lessonPath(id, tp))}>
                  <span className={`module-no${isRead(p, tp.id) ? ' done' : ''}`}>{isRead(p, tp.id) ? <Icon name="check" /> : i + 1}</span>
                  <span className="module-body">
                    <strong>{tp.title}</strong>
                    {(tp.description ?? tp.lesson?.summary) && <span className="clamp-2 muted">{tp.description ?? tp.lesson?.summary}</span>}
                  </span>
                </button>
              </li>
            ))}
        </ol>
      </main>
    </div>
  );
}

// Kiến thức cốt lõi: every core idea of the course on one page (a lesson in steps gives the points of
// its recap), then the core questions to practise.
export function CorePage({ deck }: { deck: Deck }) {
  const data = useData();
  const { t } = useI18n();
  const id = deck.deck.id;
  const p = data.progress(id);
  const core = inScope(deck, p, { kind: 'critical' });
  const c = countsOf(core, p);
  const pointsOf = (tp: Topic) => tp.visual?.steps[tp.visual.steps.length - 1]?.points ?? tp.lesson?.keyPoints ?? [];
  const lessons = deck.topics.filter((tp) => pointsOf(tp).length);
  const sc = (deck.scenarios ?? []).filter((x) => scenarioStatus(p.s?.[x.id]) === 'failed').length;
  return (
    <div className="screen">
      <TopBar title={t('core.title')} sub={deck.deck.title} backTo={`/d/${id}`} />
      <main className="content">
        {!hasCore(deck) ? (
          <Empty>{t('core.none')}</Empty>
        ) : (
          <>
            <p className="muted">{t('core.intro')}</p>
            {deck.overview && (
              <section className="card core-card">
                <h2>
                  <Icon name="eye" /> {t('core.whole')}
                </h2>
                <KeyPoints points={deck.overview.keyPoints} />
              </section>
            )}
            {lessons.map((tp) => (
              <section key={tp.id} className="card">
                <button type="button" className="card-link" onClick={() => go(lessonPath(id, tp))}>
                  <h2>{tp.title}</h2>
                  <Icon name="next" />
                </button>
                <KeyPoints points={pointsOf(tp)} />
              </section>
            ))}
            {core.length > 0 && (
              <section className="card">
                <h2>{t('core.questions')}</h2>
                <p className="muted">{t('core.questionsMeta', { n: core.length, right: c.right, wrong: c.wrong })}</p>
                <Bar c={c} />
                <button type="button" className="btn primary block" onClick={() => study(id, { kind: 'critical' }, c.fresh ? 'new' : 'all')}>
                  <Icon name="play" /> {t('core.practice')}
                </button>
              </section>
            )}
            {sc > 0 && (
              <button type="button" className="btn block" onClick={() => go(`/d/${id}/interview?f=failed`)}>
                <Icon name="chat" /> {t('core.failedScenarios', { n: sc })}
              </button>
            )}
          </>
        )}
      </main>
    </div>
  );
}
