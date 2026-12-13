/* Landing strings only: named JSON imports let the bundler leave the app strings out of the landing. */
import { useMemo } from 'react';
import { landing as ar } from './ar.json';
import { landing as fr } from './fr.json';
import { landing as en } from './en.json';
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
