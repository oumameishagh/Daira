/* Member status as shown to others (brief §13): focus teal, break amber, out of the circle grey,
   offline ink 20%, idle ink. Never red. A member whose heartbeat is older than 150 s is offline. */

import { initialOf } from '../lib/names.js';
import { toMillis } from '../lib/session.js';

export const STALE_MS = 150000;

/* The i18n key of the word for each status, as read aloud with a member's name. */
export const STATUS_WORD = { focus: 'focus', break: 'break', left: 'status_left', offline: 'status_offline', idle: 'status_idle' };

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

/* Member documents of the people in `memberIds`, in join order. A document left behind by someone no
   longer in the circle (a leave that failed halfway) is ignored, and so is a member without a document. */
export function orderedMembers(memberIds, docs) {
  const byId = new Map((docs || []).map((m) => [m.id, m]));
  return (memberIds || []).map((id) => byId.get(id)).filter(Boolean);
}

/* The people of a circle as its pages show them: in join order, each with the status others see, an
   initial, and the label read aloud ("Sidi · Focus"; `t` translates the status word). */
export function circlePeople(circle, docs, { uid, now, session, t }) {
  return orderedMembers(circle && circle.members, docs).map((m) => {
    const status = memberStatus(m, now, session);
    const name = m.name || '';
    return { id: m.id, name, you: m.id === uid, initial: initialOf(name), status, label: `${name} · ${t(STATUS_WORD[status])}` };
  });
}

/* How many members are in the session right now (focus or break, not out of the circle or offline). */
export function studyingCount(members, now, session) {
  return members.reduce((n, m) => n + (['focus', 'break'].includes(memberStatus(m, now, session)) ? 1 : 0), 0);
}
