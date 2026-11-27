import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { localize } from '../deck/localize';
import { type Deck, LANGS, type Lang } from '../deck/schema';
import { type Entry, type Key, STRINGS } from './strings';

// The app's language (owner, 2026-11-28): the words of the interface, and the content of a deck that
// carries a translation into it. One setting for both, kept on this device. Code outside React (the
// sync's error texts) reads the same setting through `tr`.

export type { Key };
export type Params = Record<string, string | number>;

const KEY = 'lhs-lang';
function firstLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && (LANGS as readonly string[]).includes(saved)) return saved as Lang;
  } catch {
    // storage blocked: fall back to the device's language
  }
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'vi').slice(0, 2);
  return nav === 'de' || nav === 'en' ? nav : 'vi';
}

let current: Lang = firstLang();
if (typeof document !== 'undefined') document.documentElement.lang = current;

function pick(entry: Entry, params?: Params): string {
  if (typeof entry === 'string') return entry;
  return Number(params?.n) === 1 ? entry.one : entry.other;
}

export function tr(key: Key, params?: Params, lang: Lang = current): string {
  const text = pick(STRINGS[lang][key] ?? STRINGS.vi[key], params);
  return params ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : text;
}

export const DATE_LOCALE: Record<Lang, string> = { vi: 'vi-VN', en: 'en-GB', de: 'de-DE' };

type I18n = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: Key, params?: Params) => string;
  loc: (deck: Deck) => Deck; // the deck in this language, where it has a translation
  locale: string;
};

const Ctx = createContext<I18n | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setState] = useState<Lang>(current);
  const setLang = useCallback((l: Lang) => {
    current = l;
    try {
      localStorage.setItem(KEY, l);
    } catch {
      // the choice then lasts until the app closes
    }
    document.documentElement.lang = l;
    setState(l);
  }, []);
  const value = useMemo<I18n>(
    () => ({
      lang,
      setLang,
      t: (key, params) => tr(key, params, lang),
      loc: (deck) => localize(deck, lang),
      locale: DATE_LOCALE[lang],
    }),
    [lang, setLang],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error('useI18n outside <LangProvider>');
  return v;
}
