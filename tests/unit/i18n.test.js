import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import ar from '../../src/i18n/ar.json';
import fr from '../../src/i18n/fr.json';
import en from '../../src/i18n/en.json';
import { applyLang, fill, langFromNavigator } from '../../src/i18n/index.jsx';
import { fmtDuration, fmtHours } from '../../src/i18n/app.js';

const FILES = { ar, fr, en };
const SECTIONS = ['landing', 'app'];
const placeholders = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',');

describe('i18n files', () => {
  it('have the same sections and keys in every language', () => {
    for (const s of SECTIONS) {
      const keys = Object.keys(en[s]).sort();
      expect(keys.length).toBeGreaterThan(0);
      expect(Object.keys(ar[s]).sort()).toEqual(keys);
      expect(Object.keys(fr[s]).sort()).toEqual(keys);
    }
    expect(Object.keys(ar).sort()).toEqual(SECTIONS.slice().sort());
  });

  it('have no empty values and the same placeholders in every language', () => {
    for (const s of SECTIONS) {
      for (const key of Object.keys(en[s])) {
        for (const [lang, file] of Object.entries(FILES)) {
          expect(typeof file[s][key], `${lang}.${s}.${key}`).toBe('string');
          expect(file[s][key].trim(), `${lang}.${s}.${key}`).not.toBe('');
          expect(placeholders(file[s][key]), `${lang}.${s}.${key}`).toBe(placeholders(en[s][key]));
        }
      }
    }
  });

  it('match the brief copy exactly (Daira-Design-System/copy.md)', () => {
    const md = readFileSync(new URL('../../Daira-Design-System/copy.md', import.meta.url), 'utf8');
    let section = null, checked = 0;
    for (const line of md.split('\n')) {
      if (line.startsWith('## App')) section = 'app';
      if (line.startsWith('## Landing')) section = 'landing';
      const m = line.match(/^\| ([a-z0-9_ ]+) \| (.+?) \| (.+?) \| (.+?) \|$/);
      if (!m || !section || m[1] === 'Key') continue;
      const key = m[1].trim().replace(/ /g, '_');
      expect(ar[section][key], `ar.${section}.${key}`).toBe(m[2].trim());
      expect(fr[section][key], `fr.${section}.${key}`).toBe(m[3].trim());
      expect(en[section][key], `en.${section}.${key}`).toBe(m[4].trim());
      checked++;
    }
    expect(checked).toBe(64);
  });

  it('never start an error with "Error:"', () => {
    for (const file of Object.values(FILES)) {
      for (const s of SECTIONS) {
        for (const v of Object.values(file[s])) expect(v).not.toMatch(/^(Error|Erreur|خطأ)\s*:/);
      }
    }
  });
});

describe('language helpers', () => {
  it('pick the default language from navigator.language', () => {
    expect(langFromNavigator('ar-MR')).toBe('ar');
    expect(langFromNavigator('AR')).toBe('ar');
    expect(langFromNavigator('fr-FR')).toBe('fr');
    expect(langFromNavigator('en-US')).toBe('en');
    expect(langFromNavigator('es')).toBe('en');
    expect(langFromNavigator('')).toBe('en');
  });

  it('fill placeholders and leave unknown ones alone', () => {
    expect(fill('Good morning, {name}', { name: 'Mariam' })).toBe('Good morning, Mariam');
    expect(fill('{n} of {goal} sessions', { n: 8, goal: 10 })).toBe('8 of 10 sessions');
    expect(fill('{n} studying now', {})).toBe('{n} studying now');
    expect(fill('plain')).toBe('plain');
  });

  it('update <html lang dir> live', () => {
    const el = { lang: 'en', dir: 'ltr' };
    globalThis.document = { documentElement: el };
    applyLang('ar');
    expect(el).toEqual({ lang: 'ar', dir: 'rtl' });
    applyLang('fr');
    expect(el).toEqual({ lang: 'fr', dir: 'ltr' });
    delete globalThis.document;
  });

  it('format durations and hours with Western digits', () => {
    expect(fmtDuration('en', 130)).toBe('2h10');
    expect(fmtDuration('fr', 180)).toBe('3h');
    expect(fmtDuration('en', 48)).toBe('48min');
    expect(fmtDuration('ar', 130)).toBe('2 س 10 د');
    expect(fmtDuration('ar', 0)).toBe('0 د');
    expect(fmtHours('en', 7.5)).toBe('7.5 h');
    expect(fmtHours('ar', 3)).toBe('3 س');
  });
});
