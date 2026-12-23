'use client';
import { useCallback, useEffect, useState } from 'react';

/** Change this per product so themes don't collide on the same domain. */
export const THEME_STORAGE_KEY = 'wotsocial.theme';
const EVENT = 'kit-theme';

export type ThemePref = 'light' | 'dark' | 'system';

/** Inline in <head> (before any CSS paints) so there is no light/dark flash on load. */
export const THEME_BOOT = `(function(){try{var p=localStorage.getItem('${THEME_STORAGE_KEY}')||'system';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';}catch(e){}})();`;

function apply(pref: ThemePref) {
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  window.dispatchEvent(new Event(EVENT));
}

/** Current preference plus a setter that persists it and repaints. */
export function useTheme() {
  const [pref, setPref] = useState<ThemePref>('system');
  useEffect(() => {
    try { setPref((localStorage.getItem(THEME_STORAGE_KEY) as ThemePref) || 'system'); } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => {
    if (pref !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => apply('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [pref]);
  const set = useCallback((p: ThemePref) => {
    setPref(p);
    try { localStorage.setItem(THEME_STORAGE_KEY, p); } catch { /* storage unavailable */ }
    apply(p);
  }, []);
  return { pref, set };
}

/** Reads CSS custom properties and re-reads them on theme change (for SVG/canvas charts). */
export function useCssVars<T extends string>(names: readonly T[]): Record<T, string> {
  const read = () => {
    const cs = typeof window === 'undefined' ? null : getComputedStyle(document.documentElement);
    return Object.fromEntries(names.map((n) => [n, cs?.getPropertyValue(`--${n}`).trim() ?? ''])) as Record<T, string>;
  };
  const [vars, setVars] = useState<Record<T, string>>(() => read());
  useEffect(() => {
    const on = () => setVars(read());
    on();
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return vars;
}
