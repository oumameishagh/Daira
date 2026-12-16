/* Language core: detection, live <html lang dir>, and string filling. Holds no strings itself, so the
   landing (./landing.js) and the app (./app.js) each bundle only their own part of the JSON files. */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const LANGS = ['ar', 'fr', 'en'];
export const LANG_OPTIONS = [
  { value: 'ar', label: 'ع', name: 'العربية', lang: 'ar' },
  { value: 'fr', label: 'FR', name: 'Français', lang: 'fr' },
  { value: 'en', label: 'EN', name: 'English', lang: 'en' },
];
const STORE_KEY = 'daira.lang';

/* ar* → Arabic, fr* → French, anything else → English. */
export function langFromNavigator(tag) {
  const n = String(tag || '').toLowerCase();
  return n.startsWith('ar') ? 'ar' : n.startsWith('fr') ? 'fr' : 'en';
}

export function storedLang() {
  try {
    const v = localStorage.getItem(STORE_KEY);
    return LANGS.includes(v) ? v : null;
  } catch {
    return null;
  }
}

export function initialLang() {
  return storedLang() || langFromNavigator(typeof navigator !== 'undefined' ? navigator.language : 'en');
}

export function dirOf(lang) {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

/* Updates <html lang dir> right away, so the whole page mirrors in the same frame. */
export function applyLang(lang, persist = false) {
  const el = document.documentElement;
  el.lang = lang;
  el.dir = dirOf(lang);
  if (persist) {
    try { localStorage.setItem(STORE_KEY, lang); } catch { /* private mode: the choice lasts for this visit */ }
  }
}

/* "Good morning, {name}" + { name: 'Mariam' } → "Good morning, Mariam". Unknown placeholders stay as they are. */
export function fill(str, vars) {
  if (!vars) return str;
  return str.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

export function makeT(dict) {
  return (key, vars) => fill(dict[key] ?? key, vars);
}

/* Locale for Intl formatting. Arabic keeps Western digits everywhere («22/28», «38:12»). */
export function intlLocale(lang) {
  return lang === 'ar' ? 'ar-u-nu-latn' : lang;
}

const LangContext = createContext({ lang: 'en', dir: 'ltr', setLang: () => {} });

export function LangProvider({ initial, children }) {
  const [lang, setLangState] = useState(() => initial || initialLang());
  useEffect(() => { applyLang(lang); }, [lang]);
  const setLang = useCallback((next) => {
    if (!LANGS.includes(next)) return;
    applyLang(next, true);
    setLangState(next);
  }, []);
  const value = useMemo(() => ({ lang, dir: dirOf(lang), setLang }), [lang, setLang]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  return useContext(LangContext);
}
