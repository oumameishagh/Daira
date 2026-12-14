/* Member status as shown to others (brief §13): focus teal, break amber, out of the circle grey,
   offline ink 20%, idle ink. Never red. A member whose heartbeat is older than 150 s is offline. */

export const STALE_MS = 150000;

const millis = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : typeof t === 'number' ? t : null);

export function memberStatus(member, now = Date.now()) {
  const s = member && member.status;
  const seen = millis(member && member.lastSeen);
  if (seen !== null && now - seen > STALE_MS && s !== 'idle') return 'offline';
  return s === 'focus' || s === 'break' || s === 'left' ? s : 'idle';
}

/* How many members are in the session right now (focus or break, not out of the circle or offline). */
export function studyingCount(members, now = Date.now()) {
  return members.reduce((n, m) => n + (['focus', 'break'].includes(memberStatus(m, now)) ? 1 : 0), 0);
}
