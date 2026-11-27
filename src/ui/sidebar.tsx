import { useEffect, useState } from 'react';
import type { Deck } from '../deck/schema';
import { groupsOf, lessonPath } from '../engine/course';
import { isRead, learnable } from '../engine/progress';
import { useI18n } from '../i18n';
import { useData } from '../store/app-data';
import { APP_VERSION } from '../version';
import { DRAWER, Icon } from './parts';
import { go, match } from './router';
import { projectPath } from './screens/home';

// The left side (owner, 2026-11-28): projects, each the root folder of one subject; inside, its
// decks as module folders; inside a deck, its chapters and lessons. Always there on a wide screen,
// a drawer on a phone (opened by the menu button of any screen). The way back to the projects, the
// language and the settings sit with it.

type Where = { project: string | null | undefined; deck: string | null; topic: string | null };

function whereIs(path: string, decks: Deck[]): Where {
  const bare = path.split('?')[0];
  if (bare === '/p') {
    const n = new URLSearchParams(path.split('?')[1] ?? '').get('n');
    return { project: n || null, deck: null, topic: null };
  }
  const m = match('/d/:id', bare.split('/').slice(0, 3).join('/'));
  if (!m) return { project: undefined, deck: null, topic: null };
  const deck = decks.find((d) => d.deck.id === m.id);
  const lesson = match('/d/:id/:kind/:topic', bare);
  const topic = lesson && (lesson.kind === 'l' || lesson.kind === 't') ? lesson.topic : null;
  return { project: deck ? (deck.deck.project ?? null) : undefined, deck: m.id, topic };
}

const pkey = (name: string | null) => `p:${name ?? ''}`;

export function Sidebar({ path }: { path: string }) {
  const data = useData();
  const { t, lang, setLang } = useI18n();
  const here = whereIs(path, data.decks);
  const [drawer, setDrawer] = useState(false);
  const [open, setOpen] = useState<Set<string>>(() => new Set());

  // The project and deck on screen are unfolded; the drawer closes once a screen is chosen.
  useEffect(() => {
    setDrawer(false);
    setOpen((o) => {
      const n = new Set(o);
      if (here.project !== undefined) n.add(pkey(here.project));
      if (here.deck) n.add(`d:${here.deck}`);
      return n.size === o.size ? o : n;
    });
  }, [path]);
  useEffect(() => {
    const on = () => setDrawer(true);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    window.addEventListener(DRAWER, on);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener(DRAWER, on);
      window.removeEventListener('keydown', key);
    };
  }, []);

  const toggle = (k: string) =>
    setOpen((o) => {
      const n = new Set(o);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const unassigned = data.decks.filter((d) => !d.deck.project);
  const folders: { name: string | null; decks: Deck[] }[] = [
    ...data.projects.map((name) => ({ name, decks: data.decks.filter((d) => d.deck.project === name) })),
    ...(unassigned.length ? [{ name: null, decks: unassigned }] : []),
  ];

  return (
    <>
      <div className={`scrim${drawer ? ' on' : ''}`} onClick={() => setDrawer(false)} aria-hidden />
      <aside className={`sidebar${drawer ? ' open' : ''}`} aria-label={t('nav.aria')}>
        <div className="side-head">
          <button type="button" className="brand-btn" onClick={() => go('/')}>
            <span className="brand-mark" aria-hidden>
              L
            </span>
            {t('app.name')}
          </button>
          <button type="button" className="icon-btn only-narrow" aria-label={t('common.close')} onClick={() => setDrawer(false)}>
            <Icon name="wrong" />
          </button>
        </div>
        <div className="segmented small side-lang" role="radiogroup" aria-label={t('lang.label')}>
          {(['vi', 'en', 'de'] as const).map((l) => (
            <button key={l} type="button" role="radio" aria-checked={lang === l} onClick={() => setLang(l)}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
        <nav className="side-tree">
          <button type="button" className={`side-row top${path === '/' ? ' here' : ''}`} onClick={() => go('/')}>
            <Icon name="home" />
            <span>{t('nav.home')}</span>
          </button>
          <div className="side-label">
            <span>{t('projects.title')}</span>
            <button type="button" className="icon-btn tiny" aria-label={t('projects.new')} onClick={() => go('/?new=1')}>
              <Icon name="plus" />
            </button>
          </div>
          <ul>
            {folders.map((f) => {
              const k = pkey(f.name);
              const unfolded = open.has(k);
              return (
                <li key={k}>
                  <div className={`side-row${here.project === f.name && !here.deck ? ' here' : ''}`}>
                    <button
                      type="button"
                      className="disclose"
                      aria-expanded={unfolded}
                      aria-label={f.name ?? t('projects.unassigned')}
                      onClick={() => toggle(k)}
                    >
                      <Icon name="chevron" />
                    </button>
                    <button type="button" className="side-link" onClick={() => go(projectPath(f.name))}>
                      <Icon name="folder" />
                      <span className="side-text">{f.name ?? t('projects.unassigned')}</span>
                      <span className="side-count">{f.decks.length}</span>
                    </button>
                  </div>
                  {unfolded && (
                    <ul className="side-sub">
                      {f.decks.map((raw) => (
                        <DeckBranch key={raw.deck.id} raw={raw} here={here} unfolded={open.has(`d:${raw.deck.id}`)} toggle={() => toggle(`d:${raw.deck.id}`)} />
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="side-foot">
          <button type="button" className={`side-row top${path === '/settings' ? ' here' : ''}`} onClick={() => go('/settings')}>
            <Icon name="gear" />
            <span>{t('common.settings')}</span>
          </button>
          <span className="muted small mono">v{APP_VERSION}</span>
        </div>
      </aside>
    </>
  );
}

function DeckBranch({ raw, here, unfolded, toggle }: { raw: Deck; here: Where; unfolded: boolean; toggle: () => void }) {
  const data = useData();
  const { t, loc } = useI18n();
  const d = loc(raw);
  const id = d.deck.id;
  const p = data.progress(id);
  const groups = unfolded ? groupsOf(d) : [];
  return (
    <li>
      <div className={`side-row${here.deck === id && !here.topic ? ' here' : ''}`}>
        <button type="button" className="disclose" aria-expanded={unfolded} aria-label={d.deck.title} onClick={toggle}>
          <Icon name="chevron" />
        </button>
        <button type="button" className="side-link" onClick={() => go(`/d/${id}`)}>
          <Icon name="layers" />
          <span className="side-text">{d.deck.title}</span>
        </button>
      </div>
      {unfolded && (
        <ul className="side-sub lessons">
          {groups.map((g, gi) => (
            <li key={g.chapter?.id ?? '~'}>
              {(g.chapter || groups.length > 1) && <span className="side-chapter">{g.chapter ? `${gi + 1}. ${g.chapter.title}` : t('learn.other')}</span>}
              <ul>
                {g.topics.map((tp) => {
                  const read = isRead(p, tp.id);
                  const state = !learnable(tp) ? 'planned' : read ? 'done' : tp.visual && data.lessonStep(id, tp.id) >= 0 ? 'doing' : '';
                  return (
                    <li key={tp.id}>
                      <button type="button" className={`side-lesson${here.topic === tp.id ? ' here' : ''} ${state}`} onClick={() => go(lessonPath(id, tp))}>
                        <i className="dot" aria-hidden />
                        <span className="side-text">{tp.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
