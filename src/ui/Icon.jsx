/* Tabler outline icons in currentColor, 24px grid, stroke 2, round caps and joins.
   Paths copied from Daira-Design-System/components/bundle.js. `arrow-back` points to inline-start and
   `arrow-forward` to inline-end (both flip in RTL). */
import { cx } from './helpers.js';

const ICONS = {"play":["M7 4l13 8l-13 8z"],"users":["M16 21v-2a4 4 0 0 0 -4 -4h-5a4 4 0 0 0 -4 4v2","M9.5 4a4 4 0 1 0 0 8a4 4 0 0 0 0 -8","M21 21v-2a4 4 0 0 0 -3 -3.87","M17 4.15a4 4 0 0 1 0 7.7"],"key":["M15 3a6 6 0 0 1 0 12c-.8 0 -1.6 -.15 -2.3 -.46L6 21H3v-3l6.46 -6.7A6 6 0 0 1 15 3","M15 9h.01"],"spark":["M12 2l1.9 7.1L21 11l-7.1 1.9L12 20l-1.9 -7.1L3 11l7.1 -1.9z"],"home":["M5 12l-2 0l9 -9l9 9l-2 0","M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7","M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6"],"chart-donut":["M10 3.2a9 9 0 1 0 10.8 10.8a1 1 0 0 0 -1 -1h-3.8a4.1 4.1 0 1 1 -5 -5v-4a.9 .9 0 0 0 -1 -.8","M15 3.5a9 9 0 0 1 5.5 5.5h-4.5a9 9 0 0 0 -1 -1v-4.5"],"settings":["M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065","M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"],"book":["M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0","M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0","M3 6l0 13","M12 6l0 13","M21 6l0 13"],"cup":["M5 11h14v-3h-14l0 3","M17.5 11l-1.5 10h-8l-1.5 -10","M6 8v-1a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v1","M15 5v-2"],"moon":["M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008"],"device-mobile-off":["M7.159 3.185c.256 -.119 .54 -.185 .841 -.185h8a2 2 0 0 1 2 2v9m0 4v1a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-13","M11 4h2","M3 3l18 18","M12 17v.01"],"share":["M3 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0","M15 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0","M15 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0","M8.7 10.7l6.6 -3.4","M8.7 13.3l6.6 3.4"],"arrow-left":["M5 12l14 0","M5 12l6 6","M5 12l6 -6"],"arrow-right":["M5 12l14 0","M13 18l6 -6","M13 6l6 6"],"dots-vertical":["M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0","M11 19a1 1 0 1 0 2 0a1 1 0 1 0 -2 0","M11 5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"],"minus":["M5 12l14 0"],"plus":["M12 5l0 14","M5 12l14 0"],"copy":["M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667l0 -8.666","M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1"],"check":["M5 12l5 5l10 -10"]};

export function Icon({ name, size = 24, strokeWidth = 2, title, className }) {
  let key = name;
  let flip = false;
  if (key === 'arrow-back') { key = 'arrow-left'; flip = true; }
  if (key === 'arrow-forward') { key = 'arrow-right'; flip = true; }
  const paths = ICONS[key] || [];
  return (
    <svg
      className={cx('dr-icon', flip && 'dr-icon-flip', className)}
      width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" focusable="false"
      role={title ? 'img' : undefined} aria-label={title || undefined} aria-hidden={title ? undefined : 'true'}
    >
      {paths.map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

Icon.names = Object.keys(ICONS).concat(['arrow-back', 'arrow-forward']);
