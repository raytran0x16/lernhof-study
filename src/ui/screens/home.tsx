import { type CSSProperties, type FormEvent, useState } from 'react';
import { contentLangs } from '../../deck/localize';
import type { Deck, Lang } from '../../deck/schema';
import { countsOf, percent, type Progress, readCounts } from '../../engine/progress';
import { useI18n } from '../../i18n';
import { projectName, useData } from '../../store/app-data';
import { native } from '../../sync/api';
import { Bar, Empty, Icon, TopBar } from '../parts';
import { go } from '../router';
import { SyncLine } from './sync';

// Since 1.3 (owner, 2026-11-28) the app opens on projects: a project is the root folder of one
// subject (SAP, Blockchain…), and the decks @GenDeck makes are the modules inside it. A deck names
// its project itself (deck.project), so the filing syncs with the deck; a project made here and
// still empty is kept on this device.

export const projectPath = (name: string | null) => (name ? `/p?n=${encodeURIComponent(name)}` : '/p');

// What a set of decks adds up to: lessons read, questions right, languages it can be read in.
function sum(decks: Deck[], progress: (id: string) => Progress) {
  let read = 0;
  let total = 0;
  const langs = new Set<Lang>();
  for (const d of decks) {
    const r = readCounts(d, progress(d.deck.id));
    read += r.read;
    total += r.total;
    for (const l of contentLangs(d)) langs.add(l);
  }
  return { read, total, langs: [...langs] };
}

export function Home({ create = false }: { create?: boolean }) {
  const data = useData();
  const { t, loc } = useI18n();
  const [adding, setAdding] = useState(create);
  const exam = data.exam;
  const examDeck = exam && data.deck(exam.deckId);
  const unassigned = data.decks.filter((d) => !d.deck.project);
  const nothing = !data.projects.length && !data.decks.length;
  return (
    <div className="screen">
      <TopBar
        title={t('app.name')}
        sub={t('projects.title')}
        right={
          <button type="button" className="icon-btn" aria-label={t('common.settings')} onClick={() => go('/settings')}>
            <Icon name="gear" />
          </button>
        }
      />
      <main className="content">
        {/* The phone needs no account (owner, 2026-11-18): syncing with the web is an option in Settings. */}
        <SyncLine />
        {examDeck && (
          <button type="button" className="banner" onClick={() => go('/exam')}>
            <Icon name="timer" />
            <span>
              <strong>{t('exam.pending')}</strong>
              <small>{loc(examDeck).deck.title}</small>
            </span>
            <span className="banner-go">{t('exam.resume')}</span>
          </button>
        )}
        <div className="section-head">
          <div>
            <h2>{t('projects.title')}</h2>
            <p className="muted">{t('projects.sub')}</p>
          </div>
          {!adding && (
            <button type="button" className="btn primary" onClick={() => setAdding(true)}>
              <Icon name="plus" /> {t('projects.new')}
            </button>
          )}
        </div>
        {adding && <ProjectForm onDone={() => setAdding(false)} />}
        {nothing ? (
          <Empty>
            {t('projects.empty')}
            {native && ` ${t('projects.phoneHint')}`}
          </Empty>
        ) : (
          <ul className="project-grid">
            {data.projects.map((name) => (
              <li key={name}>
                <ProjectCard name={name} decks={data.decks.filter((d) => d.deck.project === name)} />
              </li>
            ))}
            {unassigned.length > 0 && (
              <li>
                <ProjectCard name={null} decks={unassigned} />
              </li>
            )}
          </ul>
        )}
      </main>
    </div>
  );
}

function ProjectCard({ name, decks }: { name: string | null; decks: Deck[] }) {
  const data = useData();
  const { t } = useI18n();
  const s = sum(decks, data.progress);
  return (
    <button type="button" className={`project-card${name ? '' : ' loose'}`} onClick={() => go(projectPath(name))}>
      <span className="project-icon">
        <Icon name="folder" />
      </span>
      <strong className="project-name">{name ?? t('projects.unassigned')}</strong>
      <span className="muted">
        {t('projects.decks', { n: decks.length })}
        {s.total > 0 && ` · ${t('projects.lessons', { read: s.read, total: s.total })}`}
      </span>
      {s.total > 0 && <span className="meter" style={{ '--v': `${percent(s.read, s.total)}%` } as CSSProperties} />}
      {s.langs.length > 0 && (
        <span className="lang-chips">
          {s.langs.map((l) => (
            <span key={l} className="chip mono">
              {l.toUpperCase()}
            </span>
          ))}
        </span>
      )}
    </button>
  );
}

// A new project's name, or a project's new name.
export function ProjectForm({ from, onDone }: { from?: string; onDone: (name?: string) => void }) {
  const data = useData();
  const { t } = useI18n();
  const [name, setName] = useState(from ?? '');
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const n = projectName(name);
    if (!n) return setError(t('project.errEmpty'));
    if (n !== from && data.projects.includes(n)) return setError(t('project.errExists'));
    if (from) await data.renameProject(from, n);
    else await data.createProject(n);
    onDone(n);
  };
  return (
    <form className="card project-form" onSubmit={submit}>
      <label className="field">
        <span>{t('project.name')}</span>
        <input
          autoFocus
          value={name}
          maxLength={100}
          placeholder={t('project.placeholder')}
          onChange={(e) => {
            setName(e.target.value);
            setError('');
          }}
        />
      </label>
      {error && (
        <p className="ko-text" role="alert">
          {error}
        </p>
      )}
      <div className="row-btns">
        <button type="button" className="btn" onClick={() => onDone()}>
          {t('common.cancel')}
        </button>
        <button type="submit" className="btn primary">
          {from ? t('project.save') : t('project.create')}
        </button>
      </div>
    </form>
  );
}

// One project: its decks as folders, the way to add one, and renaming or removing the project.
export function ProjectScreen({ name }: { name: string | null }) {
  const data = useData();
  const { t, loc } = useI18n();
  const [renaming, setRenaming] = useState(false);
  const decks = data.decks.filter((d) => (name ? d.deck.project === name : !d.deck.project));
  const known = name === null || data.projects.includes(name);
  return (
    <div className="screen">
      <TopBar
        title={name ?? t('projects.unassigned')}
        sub={t('projects.decks', { n: decks.length })}
        backTo="/"
        right={
          name &&
          known && (
            <>
              <button type="button" className="icon-btn" aria-label={t('project.rename')} onClick={() => setRenaming((r) => !r)}>
                <Icon name="edit" />
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={t('project.delete')}
                onClick={async () => {
                  if (!confirm(t('project.deleteConfirm', { name }))) return;
                  await data.deleteProject(name);
                  go('/', { replace: true });
                }}
              >
                <Icon name="trash" />
              </button>
            </>
          )
        }
      />
      <main className="content">
        {renaming && name && (
          <ProjectForm
            from={name}
            onDone={(n) => {
              setRenaming(false);
              if (n && n !== name) go(projectPath(n), { replace: true });
            }}
          />
        )}
        {!known ? (
          <Empty>{t('deck.gone')}</Empty>
        ) : decks.length === 0 ? (
          <Empty>{t('project.empty')}</Empty>
        ) : (
          <ul className="deck-list">
            {decks.map((raw) => {
              const d = loc(raw);
              const p = data.progress(d.deck.id);
              const c = countsOf(d.questions, p);
              const reading = readCounts(d, p);
              const chapters = d.chapters?.length ?? 0;
              return (
                <li key={d.deck.id}>
                  <button type="button" className="deck-card" onClick={() => go(`/d/${d.deck.id}`)}>
                    <span className="deck-top">
                      <span className="folder-tag">
                        <Icon name="layers" /> {chapters > 0 ? t('deck.chapters', { n: chapters }) : t('import.lessonsN', { n: d.topics.length })}
                      </span>
                      <span className="muted mono">v{d.deck.version}</span>
                    </span>
                    <strong className="deck-title">{d.deck.title}</strong>
                    {d.deck.description && <span className="muted clamp-2">{d.deck.description}</span>}
                    {reading.total > 0 && <span className="meter" style={{ '--v': `${percent(reading.read, reading.total)}%` } as CSSProperties} />}
                    <span className="deck-meta">
                      {reading.total > 0 && <span>{t('deck.lessonsValue', { read: reading.read, total: reading.total })}</span>}
                      {c.total > 0 && <span>{t('deck.correct', { right: c.right, total: c.total })}</span>}
                      {c.wrong > 0 && <span className="pill ko">{t('deck.wrongNow', { n: c.wrong })}</span>}
                      <span className="lang-chips">
                        {contentLangs(raw).map((l) => (
                          <span key={l} className="chip mono">
                            {l.toUpperCase()}
                          </span>
                        ))}
                      </span>
                    </span>
                    {c.total > 0 && <Bar c={c} thin />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </main>
      {known && (
        <button type="button" className="fab" onClick={() => go(`/import${name ? `?p=${encodeURIComponent(name)}` : '?p='}`)}>
          <Icon name="plus" /> {t('project.addDeck')}
        </button>
      )}
    </div>
  );
}
