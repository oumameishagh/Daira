/* Session /circle/:code/session (brief §19), full screen. The timer is worked out from the circle's
   startedAt at server time, never counted locally, so every phone shows the same time. Page Visibility
   tells the others when someone leaves; the Screen Wake Lock keeps the screen on. At the end the visible
   minutes go to the day, a completed session counts once for the circle, and the summary opens here.
   The protocol lives in app/session/ (ADR-004): this page picks the session, composes the hooks and draws. */
import { memo, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Button, ConfirmSheet, DotRing, Loader, useToast } from '../../ui/index.js';
import { useT } from '../../i18n/app.js';
import { heartbeat } from '../../firebase/api.js';
import { clockMeasured } from '../../firebase/clock.js';
import { isCode } from '../../lib/code.js';
import { getUser } from '../../lib/prefs.js';
import { sessionEnd, sessionState } from '../../lib/session.js';
import { dayKey, isoWeekId } from '../../lib/time.js';
import { navigate } from '../../router.jsx';
import {
  useClockSettled, useCollection, useDocData, useMyName, useSessionNow, useWakeLock, useWidth,
} from '../hooks.js';
import { circlePeople } from '../presence.js';
import { hasOpenTally } from '../tally.js';
import { useCountOnce } from '../session/useCountOnce.js';
import { usePhaseWriter } from '../session/usePhaseWriter.js';
import { useSessionTally } from '../session/useSessionTally.js';
import { useTurnOrder } from '../session/useTurnOrder.js';
import SummarySheet from '../sheets/SummarySheet.jsx';

function mmss(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

/* The ring redraws only when a dot lights or a member changes, not with every second of the countdown. */
const membersKey = (people) => people.map((p) => p.id + p.status + p.initial + p.label).join('|');
const SessionRing = memo(
  function SessionRing({ size, dots, phase, progress, members }) {
    return <DotRing size={size} dots={dots} phase={phase} progress={progress} members={members} memberSize={size < 320 ? 40 : 46} />;
  },
  (a, b) => a.size === b.size && a.dots === b.dots && a.phase === b.phase && a.progress === b.progress
    && membersKey(a.members) === membersKey(b.members),
);

export default function Session({ params }) {
  const t = useT();
  const toast = useToast();
  const code = String(params.code || '').toUpperCase();
  const user = getUser();
  const uid = user && user.uid;
  const myName = useMyName(uid);

  const circle = useDocData(isCode(code) ? ['circles', code] : null);
  const c = circle.data;
  const isMember = !!(c && uid && (c.members || []).includes(uid));
  const members = useCollection(isMember ? ['circles', code, 'members'] : null);
  const now = useSessionNow(c, 1000);
  const st = sessionState(c, now);
  const clockOk = useClockSettled();
  const [stageRef, stageWidth] = useWidth(320);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [summary, setSummary] = useState(null);

  /* The session this page shows, kept once seen: the first one seen live, or the circle's last one if this
     page was in it and reloaded after its end without handling it (its minutes are still to be added). */
  const pending = !!(clockOk && c && !st.live && c.sessionId && hasOpenTally(c.sessionId));
  const [adopted, setAdopted] = useState(null);
  const sid = adopted || (st.live ? st.sessionId : pending ? c.sessionId : null);
  if (sid && !adopted) setAdopted(sid);

  /* The circle as it was during this session, kept when the circle moves on: its times split the minutes
     and name the week. The week is that of the session's own end, so every phone counts the same one;
     listened to from the start, so the summary's circle progress is there the moment it opens. */
  const [lastSessionCircle, setLastSessionCircle] = useState(null);
  const inSession = !!(c && sid && c.sessionId === sid);
  if (inSession && c !== lastSessionCircle) setLastSessionCircle(c);
  const sessionCircle = inSession ? c : lastSessionCircle;
  const weekId = sid ? isoWeekId(new Date(sessionEnd(sessionCircle) || now)) : null;
  const week = useDocData(weekId ? ['circles', code, 'weeks', weekId] : null);

  /* The end of this phone's session, once: useSessionTally settles it when it is over (its time ran out, or
     the circle moved on) or for "End session", then the summary opens over the finished ring. */
  const over = !!(sid && clockOk && (!st.live || st.sessionId !== sid));
  const { done, settle } = useSessionTally({
    sid, uid, code, name: myName, phase: st.phase, sessionCircle, over, onOver: (result) => openSummary(result, true),
  });
  const people = circlePeople(c, members.docs, { uid, now, session: st, t });
  const order = useTurnOrder(people, st.live);
  usePhaseWriter({ code, uid, sid, sessionId: c && c.sessionId, stored: c && c.phase, target: st.live ? st.phase : 'idle', order });
  const counted = !!(summary && week.data && Array.isArray(week.data.countedSessions)
    && week.data.countedSessions.includes(summary.sessionId));
  useCountOnce({ code, uid, summary, counted, order });
  useWakeLock(!!sid && !summary);

  /* Nothing to show (not a member, or no session running once the clock is trusted): back to the circle. */
  useEffect(() => {
    if (!circle.ready || done.current) return;
    if (!c || !isMember || (!sid && clockOk && !st.live && !pending)) navigate(`/circle/${code}`, { replace: true });
  }, [circle.ready, c, isMember, sid, clockOk, st.live, pending, code, done]);

  /* Opened directly (not from the circle page): measure the clock before anything else. */
  useEffect(() => { if (isMember && !clockMeasured()) heartbeat(uid, code); }, [isMember, uid, code]);

  function openSummary({ at, tally }, natural) {
    setSummary({
      natural,
      sessionId: sid,
      day: dayKey(at),
      weekId,
      focusMin: Math.round(tally.focusMs / 60000),
      leaves: tally.leaves,
      phase: natural || !st.live ? 'focus' : st.phase,
      progress: natural || !st.live ? 1 : st.progress,
    });
  }
  function endSession() {
    setConfirmEnd(false);
    if (!done.current) openSummary(settle(), false);
  }

  /* Toasts when someone else leaves or comes back. */
  const statusKey = people.map((p) => p.id + ':' + p.status).join('|');
  const prevStatus = useRef(null);
  const announce = useEffectEvent(() => {
    const prev = prevStatus.current;
    prevStatus.current = Object.fromEntries(people.map((p) => [p.id, p.status]));
    if (!prev || done.current) return;
    for (const p of people) {
      if (p.you || !(p.id in prev)) continue;
      if (prev[p.id] !== 'left' && p.status === 'left') toast(t('left_toast', { name: p.name }), 'left');
      if (prev[p.id] === 'left' && (p.status === 'focus' || p.status === 'break')) toast(t('back_toast', { name: p.name }), 'focus');
    }
  });
  useEffect(() => { if (sid) announce(); }, [statusKey, sid]);

  const focusMin = (c && c.focusMin) || 50;
  const dots = Math.max(60, Math.round(focusMin * 6)); // one dot per 10 s of focus: 300 for 50 min, 150 for 25
  const ringSize = Math.min(360, stageWidth);

  if (summary) {
    return (
      <div className="session is-done">
        <div className="session-stage" ref={stageRef}>
          <div className="session-dial" style={{ inlineSize: ringSize, blockSize: ringSize }}>
            <SessionRing size={ringSize} dots={dots} phase={summary.phase} progress={summary.progress} members={people} />
          </div>
        </div>
        <SummarySheet
          uid={uid} summary={summary} weeklyGoal={c && c.weeklyGoal} week={week.ready ? week.data || {} : null}
          onAnother={() => navigate(`/circle/${code}`, { replace: true })}
          onFinish={() => navigate('/home', { replace: true })}
        />
      </div>
    );
  }

  if (!sid || !st.live) {
    return <div className="session session-wait"><Loader label={t('loading')} /></div>;
  }
  const remaining = st.phaseEndsAt ? st.phaseEndsAt - now : (st.phase === 'break' ? c.breakMin : c.focusMin) * 60000;

  return (
    <div className="session">
      <p className="session-instruction">{t('phone_down')}</p>

      <div className="session-stage" ref={stageRef}>
        <div className="session-dial" style={{ inlineSize: ringSize, blockSize: ringSize }}>
          <SessionRing size={ringSize} dots={dots} phase={st.phase} progress={Math.floor(st.progress * dots) / dots} members={people} />
          <div className="session-center">
            <bdi className="session-time" dir="ltr" role="timer">{mmss(remaining)}</bdi>
            <span className={'session-phase is-' + st.phase}>{t(st.phase)}</span>
          </div>
        </div>
      </div>

      <p className="session-note" aria-live="polite">{st.phase === 'break' ? t('break_text') : ''}</p>

      <Button variant="text" size="sm" className="session-end" onClick={() => setConfirmEnd(true)}>{t('end')}</Button>

      <ConfirmSheet
        open={confirmEnd} title={t('end_confirm')} text={t('end_confirm_text')}
        confirmLabel={t('end')} cancelLabel={t('cancel')}
        onConfirm={endSession} onCancel={() => setConfirmEnd(false)}
      />
    </div>
  );
}
