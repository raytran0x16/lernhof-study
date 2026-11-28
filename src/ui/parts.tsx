import type { ReactNode } from 'react';
import { baseLang } from '../deck/localize';
import type { Deck } from '../deck/schema';
import { type Counts, percent } from '../engine/progress';
import { useI18n } from '../i18n';
import { back, go } from './router';

// Small pieces every screen uses: the top bar, the progress bar, rings, a tab bar inside a deck.

// The sidebar is a drawer on a narrow screen; any screen's menu button opens it.
export const DRAWER = 'lernhof:drawer';
export const openDrawer = () => window.dispatchEvent(new Event(DRAWER));

export function TopBar(props: { title: string; sub?: string; backTo?: string; right?: ReactNode }) {
  const { t } = useI18n();
  return (
    <header className="topbar">
      {props.backTo !== undefined && (
        <button type="button" className="icon-btn" aria-label={t('common.back')} onClick={() => back(props.backTo!)}>
          <Icon name="back" />
        </button>
      )}
      <div className="topbar-text">
        <h1>{props.title}</h1>
        {props.sub && <p>{props.sub}</p>}
      </div>
      {props.right}
      <button type="button" className="icon-btn only-narrow" aria-label={t('common.menu')} onClick={openDrawer}>
        <Icon name="menu" />
      </button>
    </header>
  );
}

// Right in green, wrong in red, the rest still to learn.
export function Bar({ c, thin }: { c: Counts; thin?: boolean }) {
  const { t } = useI18n();
  return (
    <div
      className={`bar${thin ? ' thin' : ''}`}
      role="img"
      aria-label={`${c.right} ${t('stats.qRight')}, ${c.wrong} ${t('stats.qWrong')}, ${c.fresh} ${t('learn.filterNew').toLowerCase()}`}
    >
      <span className="right" style={{ width: `${(c.right / (c.total || 1)) * 100}%` }} />
      <span className="wrong" style={{ width: `${(c.wrong / (c.total || 1)) * 100}%` }} />
    </div>
  );
}

export function Ring({ value, label, tone }: { value: number; label: string; tone: 'accent' | 'right' }) {
  const r = 34;
  const len = 2 * Math.PI * r;
  return (
    <figure className={`ring ${tone}`}>
      <svg viewBox="0 0 80 80" aria-hidden>
        <circle cx="40" cy="40" r={r} className="track" />
        {value > 0 && <circle cx="40" cy="40" r={r} className="fill" strokeDasharray={`${(value / 100) * len} ${len}`} />}
      </svg>
      <strong>{value}%</strong>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export const pct = percent;

// Learning (reading) first, then the two ways of being tested, kept apart (owner, 2026-11-18): the
// mock exam's questions and the interview's real scenarios.
export function DeckTabs({ id, here }: { id: string; here: 'home' | 'learn' | 'exams' | 'interview' | 'stats' }) {
  const { t } = useI18n();
  const tabs = [
    { key: 'home', label: t('tab.home'), icon: 'home', to: `/d/${id}` },
    { key: 'learn', label: t('tab.learn'), icon: 'book', to: `/d/${id}/topics` },
    { key: 'exams', label: t('tab.exams'), icon: 'timer', to: `/d/${id}/exams` },
    { key: 'interview', label: t('tab.interview'), icon: 'chat', to: `/d/${id}/interview` },
    { key: 'stats', label: t('tab.stats'), icon: 'chart', to: `/d/${id}/stats` },
  ] as const;
  return (
    <nav className="tabs" aria-label={t('tab.aria')}>
      {tabs.map((x) => (
        <button
          key={x.key}
          type="button"
          className="tab"
          aria-current={x.key === here ? 'page' : undefined}
          onClick={() => x.key !== here && go(x.to, { replace: true })}
        >
          <Icon name={x.icon} />
          {x.label}
        </button>
      ))}
    </nav>
  );
}

// The app's own icons: plain 2 px outlines, drawn here so no icon font is fetched.
const PATHS: Record<string, string> = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z',
  book: 'M5 4h9a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM17 20h2V6M5 17a3 3 0 0 1 3-3h9',
  timer: 'M12 8v5l3 2M9 2h6M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
  chart: 'M4 20h16M7 16v-5M12 16V6M17 16v-8',
  flag: 'M6 21V4M6 4h11l-2 4 2 4H6',
  wrong: 'M6 6l12 12M18 6L6 18',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  core: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM12 11.5v1',
  chat: 'M7 5h11a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-8l-5 4V7a2 2 0 0 1 2-2zM9 9.5h6M9 12.5h4',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  plus: 'M12 5v14M5 12h14',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  check: 'M5 12l5 5 9-10',
  play: 'M8 5l11 7-11 7z',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  shuffle: 'M4 7h3l10 10h3M4 17h3l3-3M14 10l3-3h3M17 4l3 3-3 3M17 14l3 3-3 3',
  cloud: 'M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18zM12 10v5M9.5 12.5L12 15l2.5-2.5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  chevron: 'M9 6l6 6-6 6',
  replay: 'M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4',
  pause: 'M8 5v14M16 5v14',
  cloudOff: 'M7 18h10a4 4 0 0 0 1.6-.3M20.8 13.5A4 4 0 0 0 17.5 10a6 6 0 0 0-8.4-4.6M6.3 8.3A6 6 0 0 0 6 11.5 3.3 3.3 0 0 0 7 18M3 3l18 18',
};

export function Icon({ name }: { name: string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

// Said once on a deck's pages when the deck has no translation into the app's language.
export function LangNote({ deck }: { deck: Deck }) {
  const { t, lang } = useI18n();
  const shown = baseLang(deck);
  if (shown === lang) return null;
  return (
    <p className="note">
      <Icon name="globe" /> {t('lang.missing', { lang: t(`lang.in.${lang}`), base: shown ? t(`lang.in.${shown}`) : (deck.deck.language ?? '?') })}
    </p>
  );
}
