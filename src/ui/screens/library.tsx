import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { useRef, useState } from 'react';
import { parseDeck } from '../../deck/parse';
import type { Deck } from '../../deck/schema';
import type { MergeSummary } from '../../engine/merge';
import { LANGS } from '../../deck/schema';
import { useI18n } from '../../i18n';
import { makeBackup, readBackup } from '../../store/backup';
import { projectName, useData } from '../../store/app-data';
import { APP_VERSION } from '../../version';
import { Icon, TopBar } from '../parts';
import { go } from '../router';
import { projectPath } from './home';
import { SyncCard } from './sync';

type Outcome =
  | { kind: 'problems'; problems: string[] }
  | { kind: 'added'; deck: Deck; skipped?: number }
  | { kind: 'updated'; deck: Deck; summary: MergeSummary; skipped?: number };

// Import a deck from a file (a .json from the Claude app, Drive, Telegram, …) or pasted text, into
// the project chosen first (owner, 2026-11-28: "adding a deck means choosing its project").
const NEW = '\u0000new';

export function ImportScreen({ project }: { project?: string | null }) {
  const data = useData();
  const { t, loc } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // null: from the project screen of the unfiled decks; undefined: from anywhere else.
  const [target, setTarget] = useState<string>(() => (project === undefined ? (data.projects[0] ?? '') : (project ?? '')));
  const [fresh, setFresh] = useState('');
  const into = target === NEW ? projectName(fresh) : target;

  const take = async (raw: string) => {
    if (target === NEW && !into) return setOutcome({ kind: 'problems', problems: [t('project.errEmpty')] });
    setBusy(true);
    try {
      const r = parseDeck(raw);
      if (!r.ok) return setOutcome({ kind: 'problems', problems: r.problems });
      const old = data.deck(r.deck.deck.id);
      if (old && r.deck.deck.version < old.deck.version) {
        if (!confirm(t('import.older', { next: r.deck.deck.version, old: old.deck.version }))) return setOutcome(null);
      }
      if (target === NEW) await data.createProject(into);
      const summary = await data.importDeck(r.deck, into || null);
      const deck = { ...r.deck, deck: { ...r.deck.deck, project: into || undefined } };
      setOutcome(summary ? { kind: 'updated', deck, summary, skipped: r.skipped } : { kind: 'added', deck, skipped: r.skipped });
      if (target === NEW) {
        setTarget(into);
        setFresh('');
      }
      setText('');
    } finally {
      setBusy(false);
    }
  };

  const shown = outcome && outcome.kind !== 'problems' ? loc(outcome.deck) : null;
  return (
    <div className="screen">
      <TopBar title={t('import.title')} backTo={project === undefined ? '/' : projectPath(project)} />
      <main className="content">
        <section className="card">
          <label className="field">
            <span>
              <Icon name="folder" /> {t('import.project')}
            </span>
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              {data.projects.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
              <option value="">{t('projects.unassigned')}</option>
              <option value={NEW}>{t('import.newProject')}</option>
            </select>
          </label>
          {target === NEW && (
            <label className="field">
              <span>{t('project.name')}</span>
              <input autoFocus value={fresh} maxLength={100} placeholder={t('project.placeholder')} onChange={(e) => setFresh(e.target.value)} />
            </label>
          )}
        </section>
        <section className="card">
          <h2>{t('import.fromFile')}</h2>
          <p className="muted">{t('import.fileHint')}</p>
          <input
            ref={input}
            type="file"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) await take(await f.text());
            }}
          />
          <button type="button" className="btn primary block" disabled={busy} onClick={() => input.current?.click()}>
            <Icon name="file" /> {t('import.choose')}
          </button>
        </section>
        <section className="card">
          <h2>{t('import.paste')}</h2>
          <textarea
            className="paste"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('import.pastePlaceholder')}
            spellCheck={false}
            aria-label={t('import.pasteAria')}
          />
          <button type="button" className="btn block" disabled={busy || !text.trim()} onClick={() => take(text)}>
            {t('import.pasteGo')}
          </button>
        </section>

        {outcome?.kind === 'problems' && (
          <section className="card problems" role="alert">
            <h2>{t('import.failed')}</h2>
            <p className="muted">{t('import.sendToClaude')}</p>
            <ul>
              {outcome.problems.map((p, i) => (
                <li key={i}>
                  <code>{p}</code>
                </li>
              ))}
            </ul>
          </section>
        )}
        {shown && (outcome?.kind === 'added' || outcome?.kind === 'updated') && (
          <section className="card success" role="status">
            <h2>{outcome.kind === 'added' ? t('import.added') : t('import.updated')}</h2>
            <p>
              <strong>{shown.deck.title}</strong> · {t('import.lessonsN', { n: shown.topics.length })} · {t('import.questionsN', { n: shown.questions.length })}
              {(shown.scenarios?.length ?? 0) > 0 && ` · ${t('import.scenariosN', { n: shown.scenarios!.length })}`}
            </p>
            {outcome.kind === 'updated' && (
              <p className="muted">
                {t('import.changes', {
                  from: outcome.summary.from,
                  to: outcome.summary.to,
                  added: outcome.summary.added,
                  changed: outcome.summary.changed,
                  removed: outcome.summary.removed,
                })}
              </p>
            )}
            <p className="muted">{t('import.into', { name: shown.deck.project ?? t('projects.unassigned') })}</p>
            {outcome.skipped && <p className="muted">{t('import.skipped', { n: outcome.skipped })}</p>}
            <button type="button" className="btn primary block" onClick={() => go(`/d/${shown.deck.id}`, { replace: true })}>
              {t('import.open')}
            </button>
          </section>
        )}
      </main>
    </div>
  );
}

// Settings: a backup out and back in, and wiping everything.
export function SettingsScreen() {
  const data = useData();
  const { t, lang, setLang } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);

  const exportAll = async () => {
    const backup = makeBackup(data.decks, Object.fromEntries(data.decks.map((d) => [d.deck.id, data.progress(d.deck.id)])), data.projects);
    const name = `lernhof-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const json = JSON.stringify(backup);
    if (Capacitor.isNativePlatform()) {
      const { uri } = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title: name, files: [uri], dialogTitle: t('settings.saveDialog') }).catch(() => undefined);
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
    }
    setMessage(t('settings.created', { name }));
  };

  return (
    <div className="screen">
      <TopBar title={t('settings.title')} backTo="/" />
      <main className="content">
        <section className="card">
          <h2>
            <Icon name="globe" /> {t('lang.label')}
          </h2>
          <div className="segmented" role="radiogroup" aria-label={t('lang.label')}>
            {LANGS.map((l) => (
              <button key={l} type="button" role="radio" aria-checked={lang === l} onClick={() => setLang(l)}>
                {t(`lang.name.${l}`)}
              </button>
            ))}
          </div>
          <p className="muted">{t('lang.hint')}</p>
        </section>
        <SyncCard />
        <section className="card">
          <h2>{t('settings.backup')}</h2>
          <p className="muted">{t('settings.backupHint')}</p>
          <button type="button" className="btn primary block" onClick={exportAll} disabled={!data.decks.length}>
            {t('settings.export')}
          </button>
          <input
            ref={input}
            type="file"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              const r = readBackup(await f.text());
              if (!r.ok) return setProblems(r.problems);
              setProblems([]);
              if (!confirm(t('settings.restoreConfirm', { n: r.backup.decks.length }))) return;
              await data.restore(r.backup);
              setMessage(t('settings.restored'));
            }}
          />
          <button type="button" className="btn block" onClick={() => input.current?.click()}>
            {t('settings.restore')}
          </button>
          {message && <p className="ok-text" role="status">{message}</p>}
          {problems.length > 0 && (
            <ul className="problems" role="alert">
              {problems.map((p, i) => (
                <li key={i}>
                  <code>{p}</code>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <h2>{t('settings.privacy')}</h2>
          <p className="muted">{t('settings.privacyBody', { host: 'lernhof-study.vercel.app' })}</p>
        </section>
        <section className="card">
          <h2>{t('settings.wipe')}</h2>
          <button
            type="button"
            className="btn danger block"
            disabled={!data.decks.length}
            onClick={async () => {
              const linked = data.link === 'linked';
              if (
                confirm(
                  linked ? t('settings.wipeLinked') : t('settings.wipeLocal'),
                )
              ) {
                await data.wipe();
                setMessage(t('settings.wiped'));
              }
            }}
          >
            <Icon name="trash" /> {t('settings.wipeAll')}
          </button>
        </section>
        <p className="muted center">{t('settings.version', { v: APP_VERSION })}</p>
      </main>
    </div>
  );
}
