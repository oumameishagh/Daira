/* App strings and formatting helpers. */
import { useMemo } from 'react';
import ar from './ar.json?section=app';
import fr from './fr.json?section=app';
import en from './en.json?section=app';
import { intlLocale, makeT, useLang } from './index.jsx';

const DICTS = { ar, fr, en };

export function tFor(lang) {
  return makeT(DICTS[lang] || en);
}

export function useT() {
  const { lang } = useLang();
  return useMemo(() => tFor(lang), [lang]);
}

/* Minutes → "2h10", "3h", "40min"; in Arabic «2 س 10 د». Digits stay Western; wrap the result in <bdi>. */
export function fmtDuration(lang, minutes) {
  const total = Math.max(0, Math.round(minutes || 0));
  const h = Math.floor(total / 60), m = total % 60;
  if (lang === 'ar') {
    if (h && m) return `${h} س ${m} د`;
    return h ? `${h} س` : `${m} د`;
  }
  if (h && m) return `${h}h${String(m).padStart(2, '0')}`;
  return h ? `${h}h` : `${m}min`;
}

/* Hours from a stepper → "7.5 h", «7.5 س». */
export function fmtHours(lang, hours) {
  return `${+(+hours).toFixed(1)} ${tFor(lang)('hours_short')}`;
}

export function fmtDate(lang, date, options) {
  return new Intl.DateTimeFormat(intlLocale(lang), options).format(date);
}

/* "December 14 – 20", «14–20 ديسمبر»: a span of dates, as the language writes it (Western digits). */
export function fmtDateRange(lang, from, to, options) {
  const f = new Intl.DateTimeFormat(intlLocale(lang), options);
  return typeof f.formatRange === 'function' ? f.formatRange(from, to) : `${f.format(from)} – ${f.format(to)}`;
}

/* Seven narrow weekday labels, Monday first. */
export function weekdayLabels(lang) {
  const monday = new Date(2026, 0, 5); // a Monday
  return Array.from({ length: 7 }, (_, i) =>
    fmtDate(lang, new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i), { weekday: 'narrow' })
  );
}
