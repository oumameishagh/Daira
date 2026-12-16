/* Member status as shown to others (brief §13): focus teal, break amber, out of the circle grey,
   offline ink 20%, idle ink. Never red. A member whose heartbeat is older than 150 s is offline. */

import { toMillis } from '../lib/session.js';

export const STALE_MS = 150000;

/* What others see for a member, given the circle's session (sessionState). A member is in the session
   only if their document carries its sessionId (written when they enter the session page), so a status
   left over from an earlier session never shows. Between sessions: here (idle) or offline. In the session:
   out of the circle stays visible however long it lasts; otherwise a heartbeat older than 150 s reads
   offline, and anyone studying shows the session's current phase. */
export function memberStatus(member, now, session) {
  const seen = toMillis(member && member.lastSeen);
  const stale = seen !== null && now - seen > STALE_MS;
  const inSession = !!(session && session.live && member && member.sessionId === session.sessionId);
  if (!inSession) return stale ? 'offline' : 'idle';
  if (member.status === 'left') return 'left';
  if (stale) return 'offline';
  return member.status === 'focus' || member.status === 'break' ? session.phase : 'idle';
}

/* How many members are in the session right now (focus or break, not out of the circle or offline). */
export function studyingCount(members, now, session) {
  return members.reduce((n, m) => n + (['focus', 'break'].includes(memberStatus(m, now, session)) ? 1 : 0), 0);
}
