/* People's and circles' names, cleaned the same way wherever they are typed (Start, Settings, the create
   sheet) and shown the same way wherever they appear (avatars, member clusters). */

/* The longest names, in UTF-16 units: what an input's maxLength counts and what the rules accept. */
export const PERSON_NAME_MAX = 20;
export const CIRCLE_NAME_MAX = 24;

/* The characters a reader sees (grapheme clusters: an emoji, a letter with its accents), or code points
   where the browser has no Intl.Segmenter. */
function characters(s) {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s), (x) => x.segment);
  }
  return Array.from(s);
}

/* A name as it is stored: trimmed, every run of spaces made one, and at most `max` UTF-16 units without
   cutting a character in half. '' when nothing is left. */
export function cleanName(raw, max) {
  const flat = String(raw ?? '').trim().replace(/\s+/g, ' ');
  let out = '';
  for (const ch of characters(flat)) {
    if (out.length + ch.length > max) break;
    out += ch;
  }
  return out.trimEnd();
}

/* First character of a name, upper-cased, for avatars and member clusters ('·' for no name). */
export function initialOf(name) {
  const first = characters(String(name ?? '').trim())[0] || '·';
  return first.toLocaleUpperCase();
}
