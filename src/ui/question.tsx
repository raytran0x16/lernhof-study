import { useState } from 'react';
import type { Question } from '../deck/schema';
import { type Answer, isAnswered, isRight } from '../engine/answer';
import { useI18n } from '../i18n';
import { Icon } from './parts';

// One question as every mode shows it. Choices are numbered 1…n and never shuffled (the @GenDeck
// skill's explanations refer to them by number). Text from the file is shown as text only: React
// escapes it, nothing is read as HTML, and a source opens only when it is an https link.
//   commit "confirm": a single choice counts on tap; several choices or typed text wait for Check.
//   commit "draft":   every change counts at once and can change again (an exam graded at the end).
export function QuestionView(props: {
  q: Question;
  number: number;
  answer: Answer | undefined;
  onAnswer?: (a: Answer) => void;
  reveal: boolean;
  commit: 'confirm' | 'draft';
  marked?: boolean;
  onMark?: () => void;
}) {
  const { q, answer, reveal } = props;
  const { t } = useI18n();
  const [draft, setDraft] = useState<Answer | undefined>(answer);
  const open = props.onAnswer !== undefined && !reveal;
  const shown = reveal ? answer : props.commit === 'draft' ? answer : draft;

  const change = (a: Answer) => {
    if (!open) return;
    if (props.commit === 'draft' || q.type === 'single') props.onAnswer!(a);
    else setDraft(a);
  };

  const right = reveal && isRight(q, answer);

  return (
    <article className="question">
      <div className="q-head">
        <span className="q-num">{t('q.number', { n: props.number })}</span>
        {q.critical && (
          <span className="critical" title={t('q.coreTitle')}>
            <Icon name="core" /> {t('q.core')}
          </span>
        )}
        <span className="q-id">[{q.id}]</span>
        {props.onMark && (
          <button type="button" className={`icon-btn mark${props.marked ? ' on' : ''}`} aria-pressed={!!props.marked} aria-label={t('q.mark')} onClick={props.onMark}>
            <Icon name="flag" />
          </button>
        )}
      </div>
      <p className="prompt">{q.prompt}</p>
      {q.image && <img className="q-image" src={q.image} alt="" />}

      {q.type !== 'text' ? (
        <ol className="choices">
          {q.choices.map((c, i) => {
            const chosen = q.type === 'single' ? shown === i : Array.isArray(shown) && shown.includes(i);
            const correct = q.type === 'single' ? q.answer === i : q.answer.includes(i);
            const state = reveal ? (correct ? 'correct' : chosen ? 'chosen-wrong' : '') : chosen ? 'chosen' : '';
            return (
              <li key={i}>
                <button
                  type="button"
                  className={`choice ${state}`}
                  aria-pressed={chosen}
                  disabled={!open}
                  onClick={() => {
                    if (q.type === 'single') change(i);
                    else {
                      const cur = Array.isArray(shown) ? shown : [];
                      change(cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort((a, b) => a - b));
                    }
                  }}
                >
                  <span className="choice-no">{i + 1}</span>
                  <span className="choice-text">{c}</span>
                  {q.type === 'multi' && <span className={`tick${chosen ? ' on' : ''}`} aria-hidden />}
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <input
          className={`text-answer${reveal ? (right ? ' correct' : ' chosen-wrong') : ''}`}
          value={typeof shown === 'string' ? shown : ''}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && props.commit === 'confirm' && isAnswered(draft)) props.onAnswer?.(draft!);
          }}
          readOnly={!open}
          placeholder={t('q.placeholder')}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label={t('q.answerAria')}
        />
      )}
      {q.type === 'multi' && !reveal && <p className="hint">{t('q.multiHint')}</p>}

      {open && props.commit === 'confirm' && q.type !== 'single' && (
        <button type="button" className="btn primary block" disabled={!isAnswered(draft)} onClick={() => props.onAnswer!(draft!)}>
          <Icon name="check" /> {t('q.check')}
        </button>
      )}

      {reveal && (
        <section className={`verdict ${right ? 'ok' : 'ko'}`} aria-live="polite">
          <strong>{right ? t('q.right') : answer === undefined ? t('q.unanswered') : t('q.wrong')}</strong>
          {!right && q.type === 'text' && <p>{t('q.solution', { a: q.accept.join(' · ') })}</p>}
          {!right && q.type === 'multi' && <p>{t('q.solution', { a: q.answer.map((a) => a + 1).join(', ') })}</p>}
          {!right && q.type === 'single' && <p>{t('q.solution', { a: q.answer + 1 })}</p>}
          {q.explanation && <p className="explain">{q.explanation}</p>}
          {q.source?.startsWith('https://') && (
            <a className="source" href={q.source} target="_blank" rel="noopener noreferrer">
              <Icon name="link" /> {t('common.source', { host: new URL(q.source).hostname })}
            </a>
          )}
        </section>
      )}
    </article>
  );
}
