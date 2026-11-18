import { useEffect, useState } from 'react';

// Hash routes (#/d/sap-mm/topics): the bundle is opened from the phone's own files, so the address
// is the only place a screen can live, and Android's back button walks the same history.
export const currentPath = () => decodeURI(location.hash.replace(/^#/, '')) || '/';

export function usePath(): string {
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    const on = () => {
      setPath(currentPath());
      window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', on);
    window.addEventListener('hashchange', on);
    window.addEventListener(ROUTE, on);
    return () => {
      window.removeEventListener('popstate', on);
      window.removeEventListener('hashchange', on);
      window.removeEventListener(ROUTE, on);
    };
  }, []);
  return path;
}

// Each history entry carries its depth inside the app ({ i }), so "back" knows whether there is a
// screen of this app behind it. (Setting location.hash also fires popstate, which made a counter
// kept beside the history drift to zero: Android's back button then left the app.)
const ROUTE = 'lernhof:route';
const depth = () => (history.state as { i?: number } | null)?.i ?? 0;
if (typeof history.state?.i !== 'number') history.replaceState({ i: 0 }, '', location.href);

export function go(path: string, opts: { replace?: boolean } = {}) {
  const url = `#${encodeURI(path)}`;
  if (opts.replace) history.replaceState({ i: depth() }, '', url);
  else history.pushState({ i: depth() + 1 }, '', url);
  window.dispatchEvent(new Event(ROUTE));
}

export function back(fallback: string) {
  if (depth() > 0) history.back();
  else go(fallback, { replace: true });
}

export const canGoBack = () => depth() > 0;

// "/d/:id/t/:topic" against "/d/sap/t/mm" → { id: 'sap', topic: 'mm' }.
export function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split('/');
  const b = path.split('?')[0].split('/');
  if (a.length !== b.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) out[a[i].slice(1)] = b[i];
    else if (a[i] !== b[i]) return null;
  }
  return out;
}
