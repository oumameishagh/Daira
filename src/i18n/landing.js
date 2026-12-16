/* Landing strings only (the ?section=landing import keeps app strings out of the landing chunk, see vite.config.js). */
import { useMemo } from 'react';
import ar from './ar.json?section=landing';
import fr from './fr.json?section=landing';
import en from './en.json?section=landing';
import { makeT, useLang } from './index.jsx';

const DICTS = { ar, fr, en };

export function useLandingT() {
  const { lang } = useLang();
  return useMemo(() => makeT(DICTS[lang] || en), [lang]);
}

/* Some landing strings list several labels with " · " (the four arcs, the s4 numbers, the footer). */
export function parts(str) {
  return str.split(' · ');
}
