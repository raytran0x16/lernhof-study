import type { CSSProperties } from 'react';
import type { Deck } from '../../deck/schema';
import { countsOf, type Filter, hasCore, readCounts, scenarioStatus, type Scope } from '../../engine/progress';
import { tr, useI18n } from '../../i18n';
import { useData } from '../../store/app-data';
import { Bar, DeckTabs, Empty, Icon, LangNote, TopBar } from '../parts';
import { go } from '../router';

// Scopes travel in the address as one word: all, critical, wrong, marked or t~<topic id>.
export const scopeToken = (s: Scope) => (s.kind === 'topic' ? `t~${s.topicId}` : s.kind);
export function scopeOf(token: string): Scope {
  if (token.startsWith('t~')) return { kind: 'topic', topicId: token.slice(2) };
  if (token === 'critical' || token === 'wrong' || token === 'marked') return { kind: token };
  return { kind: 'all' };
}
export const study = (deckId: string, scope: Scope, filter: Filter = 'all', start = 0) =>
  go(`/d/${deckId}/s/${scopeToken(scope)}/${filter}${start ? `?i=${start}` : ''}`);

export function scopeTitle(deck: Deck, s: Scope) {
  if (s.kind === 'topic') return deck.topics.find((t) => t.id === s.topicId)?.title ?? tr('scope.topic');
  return tr(`scope.${s.kind}`);
}

export function NoDeck() {
  const { t } = useI18n();
  return (
    <div className="screen">
      <TopBar title={t('deck.notFound')} backTo="/" />
      <Empty>{t('deck.gone')}</Empty>
    </div>
  );
}

// Tổng quan: how far the lessons, the questions and the interview have come, and the ways in.
// Learning comes first (owner, 2026-11-18). Since 1.3 a deck lives in a project, and can move.
export function DeckHome({ deck }: { deck: Deck }) {
  const data = useData();
  const { t } = useI18n();
  const id = deck.deck.id;
  const p = data.progress(id);
  const c = countsOf(deck.questions, p);
  const reading = readCounts(deck, p);
  const scenarios = deck.scenarios ?? [];
  const passed = scenarios.filter((x) => scenarioStatus(p.s?.[x.id]) === 'passed').length;
  const project = deck.deck.project ?? '';
  const backTo = project ? `/p?n=${encodeURIComponent(project)}` : '/p';
  return (
    <div className="screen with-tabs">
      <TopBar
        title={deck.deck.title}
        sub={[project || t('projects.unassigned'), `v${deck.deck.version}`].join(' · ')}
        backTo={backTo}
        right={
          <button
            type="button"
            className="icon-btn"
            aria-label={t('deck.delete')}
            onClick={async () => {
              const where = data.link === 'linked' ? t('deck.deleteWhere') : '';
              if (confirm(t('deck.deleteConfirm', { title: deck.deck.title, where }))) {
                await data.removeDeck(id);
                go(backTo, { replace: true });
              }
            }}
          >
            <Icon name="trash" />
          </button>
        }
      />
      <main className="content">
        <LangNote deck={deck} />
        <section className="card hero">
          {deck.deck.description && <p className="muted">{deck.deck.description}</p>}
          <ul className="progress-rows">
            {reading.total > 0 && (
              <li>
                <span>
                  <Icon name="book" /> {t('deck.lessons')}
                </span>
                <strong>{t('deck.lessonsValue', { read: reading.read, total: reading.total })}</strong>
                <span className="meter" style={{ '--v': `${(reading.read / reading.total) * 100}%` } as CSSProperties} />
              </li>
            )}
            <li>
              <span>
                <Icon name="check" /> {t('deck.questions')}
              </span>
              <strong>{t('deck.questionsValue', { right: c.right, total: c.total })}</strong>
              <Bar c={c} thin />
            </li>
            {scenarios.length > 0 && (
              <li>
                <span>
                  <Icon name="chat" /> {t('deck.interview')}
                </span>
                <strong>{t('deck.interviewValue', { passed, total: scenarios.length })}</strong>
                <span className="meter right" style={{ '--v': `${(passed / scenarios.length) * 100}%` } as CSSProperties} />
              </li>
            )}
          </ul>
        </section>
        <div className="tiles">
          <button type="button" className="tile primary" onClick={() => go(`/d/${id}/topics`)}>
            <Icon name="book" /> {t('tile.learn')}
          </button>
          <button type="button" className="tile" disabled={!hasCore(deck)} onClick={() => go(`/d/${id}/core`)}>
            <Icon name="core" /> {t('tile.core')}
          </button>
          <button type="button" className="tile" onClick={() => go(`/d/${id}/exams`)}>
            <Icon name="timer" /> {t('tile.exams')}
          </button>
          <button type="button" className="tile" onClick={() => go(`/d/${id}/interview`)}>
            <Icon name="chat" /> {t('tile.interview')} {scenarios.length > 0 && <span className="badge soft">{scenarios.length}</span>}
          </button>
          <button type="button" className="tile" disabled={!c.wrong} onClick={() => study(id, { kind: 'wrong' })}>
            <Icon name="wrong" /> {t('tile.wrong')} {c.wrong > 0 && <span className="badge">{c.wrong}</span>}
          </button>
          <button type="button" className="tile" disabled={!c.marked} onClick={() => study(id, { kind: 'marked' })}>
            <Icon name="flag" /> {t('tile.marked')} {c.marked > 0 && <span className="badge warn">{c.marked}</span>}
          </button>
        </div>
        <MoveDeck id={id} project={project} />
      </main>
      <DeckTabs id={id} here="home" />
    </div>
  );
}

// Which project the deck sits in. The project is written into the deck, so it syncs with it.
function MoveDeck({ id, project }: { id: string; project: string }) {
  const data = useData();
  const { t } = useI18n();
  const names = data.projects.includes(project) || !project ? data.projects : [project, ...data.projects];
  return (
    <label className="field inline-field">
      <span>
        <Icon name="folder" /> {t('project.move')}
      </span>
      <select
        value={project}
        onChange={(e) => {
          const to = e.target.value || null;
          void data.moveDeck(id, to);
        }}
      >
        <option value="">{t('projects.unassigned')}</option>
        {names.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}
