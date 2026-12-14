/* Member status as shown to others (brief §13): focus teal, break amber, out of the circle grey,
   offline ink 20%, idle ink. Never red. A member whose heartbeat is older than 150 s is offline. */

import { toMillis } from '../lib/session.js';

export const STALE_MS = 150000;

/* What others see for a member. Without a session running, a member is "here" (idle) or offline; during
   one, focus, break or out of the circle. A heartbeat older than 150 s always reads as offline. */
export function memberStatus(member, now = Date.now(), live = true) {
  const seen = toMillis(member && member.lastSeen);
  if (seen !== null && now - seen > STALE_MS) return 'offline';
  if (!live) return 'idle';
  const s = member && member.status;
  return s === 'focus' || s === 'break' || s === 'left' ? s : 'idle';
}

/* How many members are in the session right now (focus or break, not out of the circle or offline). */
export function studyingCount(members, now = Date.now()) {
  return members.reduce((n, m) => n + (['focus', 'break'].includes(memberStatus(m, now)) ? 1 : 0), 0);
}
