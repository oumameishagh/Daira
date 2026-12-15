/* Which scene the viewport is in, and how far through it (brief §10). A scene takes over when its section's
   top reaches the middle of the viewport, and its progress runs 0 → 1 until its section has played out: its
   bottom at the bottom of the viewport (the end of the sticky part for scenes 2 and 4, fully in view for
   the others), or, for the last scene, the end of the page. Scene 1's progress is not used.
   sections: [{ top, height }] in page coordinates; returns { active, progress }. */
export function storyPosition(sections, { scrollY, vh, docHeight }) {
  const mid = scrollY + vh / 2;
  let active = 0;
  for (let i = 1; i < sections.length; i++) if (mid >= sections[i].top) active = i;
  const s = sections[active];
  const end = active === sections.length - 1 ? docHeight - vh / 2 : s.top + s.height - vh / 2;
  const span = end - s.top;
  const progress = span > 0 ? Math.min(1, Math.max(0, (mid - s.top) / span)) : 1;
  return { active, progress };
}

/* Scene 3's four arcs, in order from 12 o'clock: shared by the dots (scenes.js) and their labels. */
export const ARCS = [
  { share: 0.35, color: 'teal', icon: 'book' },
  { share: 0.15, color: 'amber', icon: 'cup' },
  { share: 0.35, color: 'violet', icon: 'moon' },
  { share: 0.15, color: 'rose', icon: 'device-mobile-off' },
];

export const SCENE_NAMES = ['hero', 'friends', 'wheel', 'best', 'word'];
