import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import type { Deck } from '../../deck/schema';
import { lessonPath, nextLesson, placeOf } from '../../engine/course';
import { isRead, setRead } from '../../engine/progress';
import { type Key, useI18n } from '../../i18n';
import { useData } from '../../store/app-data';
import { Empty, Icon, TopBar } from '../parts';
import { go } from '../router';
import { Rich, RichParas } from '../visual/rich';
import { Scene, toneVar } from '../visual/scene';
import { Sources, TermsCard } from './learn';

// Học (1.3, owner 2026-11-28: "learning is now the whole GenDeck part"): one lesson told as steps,
// problem → solution → new problem…, over an isometric drawing of the system that changes with
// every step. The drawing, its numbers and its packets on the left (on top on a phone); the step's
// text, what changed, and the way on, beside it. Reaching the last step marks the lesson as read.

export function LessonScreen({ deck, topic }: { deck: Deck; topic: string }) {
  const data = useData();
  const { t } = useI18n();
  const id = deck.deck.id;
  const tp = deck.topics.find((x) => x.id === topic);
  const v = tp?.visual;
  const n = v?.steps.length ?? 0;
  const [i, setI] = useState(() => {
    const at = data.lessonStep(id, topic);
    return at >= 0 && at < n - 1 ? at : 0; // a finished lesson opens at its start again
  });
  const [paused, setPaused] = useState(false);
  const [replay, setReplay] = useState(0);
  const [all, setAll] = useState(true); // on opening and on replay, every thing comes in
  const prev = useRef<Set<string>>(new Set());
  const step = v?.steps[Math.min(i, n - 1)];

  const enter = useMemo(() => {
    const now = step?.scene.show ?? [];
    return new Set(all ? now : now.filter((x) => !prev.current.has(x)));
  }, [step, all]);

  useEffect(() => {
    if (!step) return;
    prev.current = new Set(step.scene.show);
    data.setLessonStep(id, topic, i);
    if (i === n - 1 && !isRead(data.progress(id), topic)) data.setProgress(id, (p) => setRead(p, topic, true));
  }, [step]);

  const move = (to: number) => {
    if (!v) return;
    if (to >= n) {
      const next = nextLesson(deck, topic);
      return go(next ? lessonPath(id, next) : `/d/${id}/topics`, { replace: true });
    }
    setAll(false);
    setI(Math.max(0, Math.min(to, n - 1)));
  };
  const again = () => {
    setAll(true);
    setPaused(false);
    setReplay((r) => r + 1);
  };

  const moveRef = useRef(move);
  moveRef.current = move;
  const iRef = useRef(i);
  iRef.current = i;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName ?? '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowRight') moveRef.current(iRef.current + 1);
      else if (e.key === 'ArrowLeft') moveRef.current(iRef.current - 1);
      else if (e.key === 'r' || e.key === 'R') setReplay((r) => r + 1);
      else if (e.key === ' ') setPaused((p) => !p);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The step bar keeps the current step in view, without moving the page.
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bar.current?.querySelector<HTMLElement>('[aria-current="step"]');
    if (el && bar.current) bar.current.scrollTo({ left: el.offsetLeft - bar.current.clientWidth / 2 + el.offsetWidth / 2, behavior: 'smooth' });
  }, [i]);

  if (!tp || !v || !step)
    return (
      <div className="screen">
        <TopBar title={t('learn.noLesson')} backTo={`/d/${id}/topics`} />
        <Empty>{t('learn.noLessonBody')}</Empty>
      </div>
    );

  const place = placeOf(deck, topic);
  const next = nextLesson(deck, topic);
  const seen = Math.max(i, data.lessonStep(id, topic), isRead(data.progress(id), topic) ? n - 1 : -1);
  const stepIndex = new Map(v.steps.map((s, k) => [s.id, k]));
  const nQuestions = deck.questions.filter((q) => q.topicId === topic).length;
  const nScenarios = (deck.scenarios ?? []).filter((x) => x.topicId === topic).length;
  const nextLabel =
    i < n - 1 ? t('lesson.nextStep', { short: v.steps[i + 1].short }) : next ? t('lesson.nextLesson', { title: next.title }) : t('lesson.finish');
  const meta = [v.minutes ? t('learn.minutes', { n: v.minutes }) : null, v.level ? t(`lesson.level.${v.level}` as Key) : null, t('learn.steps', { n })].filter(
    Boolean,
  );

  const nav = (
    <div className="lesson-nav">
      <button type="button" className="btn" disabled={i === 0} onClick={() => move(i - 1)}>
        <Icon name="back" /> {t('lesson.prev')}
      </button>
      <button type="button" className="btn primary" onClick={() => move(i + 1)}>
        <span className="ellipsis">{nextLabel}</span> <Icon name="next" />
      </button>
    </div>
  );

  return (
    <div className="screen wide lesson">
      <TopBar
        title={tp.title}
        sub={[place.chapter?.title, t('learn.lessonOf', { i: place.index, n: place.count })].filter(Boolean).join(' · ')}
        backTo={`/d/${id}/topics`}
      />
      <main className="content lesson-grid">
        <section className="stage-col">
          <div className="chips">
            {meta.map((m) => (
              <span key={m} className="chip quiet">
                {m}
              </span>
            ))}
          </div>
          <div className="stage">
            <div className="mrow">
              {(v.metrics ?? []).map((m) => {
                const x = step.metrics?.[m.id] ?? { value: '—' };
                return (
                  <div key={m.id} className={`metric ${x.tone ?? ''}`}>
                    <span>{m.label}</span>
                    <b>{x.value}</b>
                  </div>
                );
              })}
              <div className="ctrl">
                <button type="button" className="btn small" onClick={again}>
                  {t('lesson.replay')}
                </button>
                <button type="button" className="btn small" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
                  {paused ? t('lesson.resume') : t('lesson.pause')}
                </button>
              </div>
            </div>
            <Scene key={replay} visual={v} step={step} enter={enter} paused={paused} replay={replay} label={t('lesson.sceneAria')} panel={step.scene.panel} />
            {((step.scene.flows?.length ?? 0) > 0 || (v.legend?.length ?? 0) > 0) && (
              <div className="frow">
                {(step.scene.flows ?? []).map((f, k) => (
                  <span key={k} className="fl">
                    <i style={{ background: toneVar(f.tone) }} />
                    {f.label ?? f.path.map((x) => v.entities.find((e) => e.id === x)?.label ?? x).join(' → ')}
                    {f.reply && t('lesson.withReply')}
                  </span>
                ))}
                {(step.scene.flows?.length ?? 0) > 0 && (v.legend?.length ?? 0) > 0 && <span className="sep" />}
                {(v.legend ?? []).map((g, k) => (
                  <span key={`g${k}`}>
                    <i style={{ background: toneVar(g.tone) }} />
                    {g.label}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="stepper" ref={bar} role="list" aria-label={t('lesson.stepsAria')}>
            {v.steps.map((s, k) => (
              <button
                key={s.id}
                type="button"
                role="listitem"
                className={`stp${k <= seen ? ' seen' : ''}`}
                aria-current={k === i ? 'step' : undefined}
                onClick={() => move(k)}
              >
                <b>{k + 1}</b>
                <span>{s.short}</span>
              </button>
            ))}
          </div>
        </section>

        <aside className="card-col">
          <section className="card step-card">
            <div className="step-head">
              <span>{t('lesson.step', { i: i + 1, n })}</span>
              <span className={`kind k-${step.kind}`}>{t(`lesson.kind.${step.kind}` as Key)}</span>
            </div>
            <h2>{step.title}</h2>
            <div className="step-body">
              <RichParas text={step.body} />
            </div>
            {step.callout && (
              <div className={`callout ${step.callout.tone}`}>
                <b className="callout-title">{t(`lesson.call.${step.callout.tone}` as Key)}</b>
                <Rich text={step.callout.text} />
              </div>
            )}
            {step.changes && step.changes.length > 0 && (
              <>
                <h3 className="mini">{t('lesson.changes')}</h3>
                <ul className="changes">
                  {step.changes.map((c, k) => (
                    <li key={k}>
                      <i className={`op ${c.op}`}>{c.op === 'add' ? '+' : c.op === 'remove' ? '−' : '~'}</i>
                      <span>
                        <Rich text={c.text} />
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {step.points && (
              <ul className="checks">
                {step.points.map((x, k) => (
                  <li key={k}>
                    <i className="box on" />
                    <span>
                      <Rich text={x} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {step.next && (
              <p className="next-box">
                <b>{t('lesson.next')}</b> <Rich text={step.next} />
              </p>
            )}
            <div className="only-wide">{nav}</div>
            <p className="keys only-wide">{t('lesson.keys')}</p>
          </section>

          {v.goals && v.goals.length > 0 && (
            <section className="card">
              <h2>{t('lesson.goals')}</h2>
              <ul className="checks">
                {v.goals.map((g, k) => (
                  <li key={k}>
                    <i className={`box${(stepIndex.get(g.step) ?? 99) <= i ? ' on' : ''}`} />
                    <span>
                      <Rich text={g.text} />
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(nQuestions > 0 || nScenarios > 0) && (
            <section className="card">
              <h2>{t('lesson.practise')}</h2>
              <div className="row-btns">
                <button type="button" className="btn" disabled={!nQuestions} onClick={() => go(`/d/${id}/t/${topic}?v=practice`)}>
                  {t('learn.practiceN', { n: nQuestions })}
                </button>
                <button type="button" className="btn" disabled={!nScenarios} onClick={() => go(`/d/${id}/interview?t=${topic}`)}>
                  {t('learn.scenariosN', { n: nScenarios })}
                </button>
              </div>
            </section>
          )}
          {tp.lesson && <TermsCard lesson={tp.lesson} />}
          {tp.lesson && <Sources urls={tp.lesson.sources} />}
        </aside>
      </main>
      <nav className="pager only-narrow" style={{ '--progress': `${((i + 1) / n) * 100}%` } as CSSProperties}>
        {nav}
      </nav>
    </div>
  );
}
