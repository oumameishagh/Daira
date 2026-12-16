/* Session /circle/:code/session (brief §19), full screen. The timer is worked out from the circle's
   startedAt at server time, never counted locally, so every phone shows the same time. Page Visibility
   tells the others when someone leaves; the Screen Wake Lock keeps the screen on. At the end the visible
   minutes go to the day, a completed session counts once for the circle, and the summary opens here. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, ConfirmSheet, DotRing, Loader, useToast } from '../../ui/index.js';
import { useT } from '../../i18n/app.js';
import {
  addSessionMinutes, advancePhase, countSession, enterSession, heartbeat, markLeft, markStatus,
} from '../../firebase/api.js';
import { clockMeasured, onClockChange, serverNow } from '../../firebase/clock.js';
import { isCode } from '../../lib/code.js';
import { getUser } from '../../lib/prefs.js';
import { sessionEnd, sessionState, splitSpan } from '../../lib/session.js';
import { dayKey, isoWeekId } from '../../lib/time.js';
import { navigate } from '../../router.jsx';
import { useCollection, useDocData, useSessionNow, useWidth } from '../hooks.js';
import { initialOf } from '../../lib/names.js';
import { memberStatus } from '../presence.js';
import { closeTally, hasOpenTally, readTally, saveTally } from '../tally.js';
import SummarySheet from '../sheets/SummarySheet.jsx';

const STATUS_WORD = { focus: 'focus', break: 'break', left: 'status_left', offline: 'status_offline', idle: 'status_idle' };

function mmss(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

/* Keep the screen on while `active`, asking again each time the page comes back (the browser drops the
   lock when the page is hidden). Not available over plain http (LAN testing): the screen may then sleep. */
function useWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return undefined;
    let lock = null;
    let stopped = false;
    async function request() {
      if (document.visibilityState !== 'visible') return;
      try {
        const l = await navigator.wakeLock.request('screen');
        if (stopped) l.release().catch(() => {});
        else lock = l;
      } catch { /* refused (battery saver, permissions): nothing else to do */ }
    }
    request();
    const onShow = () => { if (document.visibilityState === 'visible') request(); };
    document.addEventListener('visibilitychange', onShow);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', onShow);
      if (lock) lock.release().catch(() => {});
    };
  }, [active]);
}

/* True once this phone's clock offset is measured, or after 4 s without an answer (offline). Until then
   a phone whose clock is wrong must not conclude the session is over. */
function useClockSettled() {
  const [ok, setOk] = useState(clockMeasured);
  useEffect(() => {
    if (ok) return undefined;
    const off = onClockChange(() => setOk(true));
    const id = setTimeout(() => setOk(true), 4000);
    return () => { off(); clearTimeout(id); };
  }, [ok]);
  return ok;
}

export default function Session({ params }) {
  const t = useT();
  const toast = useToast();
  const code = String(params.code || '').toUpperCase();
  const user = getUser();
  const uid = user && user.uid;

  const circle = useDocData(isCode(code) ? ['circles', code] : null);
  const c = circle.data;
  const isMember = !!(c && uid && (c.members || []).includes(uid));
  const members = useCollection(isMember ? ['circles', code, 'members'] : null);
  const now = useSessionNow(c, 1000);
  const st = sessionState(c, now);
  const clockOk = useClockSettled();
  const [stageRef, stageWidth] = useWidth(320);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const done = useRef(false);
  const [summary, setSummary] = useState(null);

  /* The session this page shows: the first one seen live, or the circle's last one if this page was in it
     and reloaded after its end without handling it (its minutes are still to be added). */
  const pending = !!(clockOk && c && !st.live && c.sessionId && hasOpenTally(c.sessionId));
  const [sid, setSid] = useState(null);
  useEffect(() => {
    if (sid) return;
    if (st.live) setSid(st.sessionId);
    else if (pending) setSid(c.sessionId);
  }, [st.live, st.sessionId, sid, pending]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Nothing to show (not a member, or no session running once the clock is trusted): back to the circle. */
  useEffect(() => {
    if (!circle.ready || done.current) return;
    if (!c || !isMember || (!sid && clockOk && !st.live && !pending)) navigate(`/circle/${code}`, { replace: true });
  }, [circle.ready, c, isMember, sid, clockOk, st.live, pending, code]);

  /* Opened directly (not from the circle page): measure the clock before anything else. */
  useEffect(() => { if (isMember && !clockMeasured()) heartbeat(uid, code); }, [isMember, uid, code]);

  /* In the session: status = phase, then follow the page's visibility; a heartbeat while visible. The page
     also counts its own visible time, split into focus and break by server time; the stretch itself is
     measured with performance.now(), so a correction of the clock offset never adds or removes time. */
  const phaseRef = useRef(st.phase);
  phaseRef.current = st.phase;
  const sessionCircle = useRef(null); // the circle as it was during this page's session
  if (c && sid && c.sessionId === sid) sessionCircle.current = c;
  // The week the session counts for: the week of its own end, so every phone picks the same one. Listened
  // to from the start, so the summary's circle progress is there the moment it opens.
  const weekId = sid ? isoWeekId(new Date(sessionEnd(sessionCircle.current) || Date.now())) : null;
  const week = useDocData(weekId ? ['circles', code, 'weeks', weekId] : null);
  const tallyRef = useRef(null);
  const flushRef = useRef(() => {});
  useEffect(() => {
    if (!sid) return undefined;
    const tally = { ...readTally(sid), closed: false }; // after a reload, or back in after ending early
    tallyRef.current = tally;
    saveTally(sid, tally);
    let mark = document.visibilityState === 'visible' ? performance.now() : null; // visible since, or null
    const flush = () => {
      if (mark === null || done.current) return;
      const p = performance.now(), to = serverNow();
      const add = splitSpan(sessionCircle.current, to - (p - mark), to);
      tally.focusMs += add.focusMs;
      tally.breakMs += add.breakMs;
      mark = p;
      saveTally(sid, tally);
    };
    flushRef.current = flush;

    enterSession(uid, code, { sessionId: sid, status: mark !== null ? phaseRef.current : 'left', name: user.name });
    const onVisibility = () => {
      if (done.current) return;
      if (document.visibilityState === 'hidden') {
        flush();
        mark = null;
        tally.leaves += 1;
        saveTally(sid, tally);
        markLeft(uid, code);
      } else {
        mark = performance.now();
        markStatus(uid, code, phaseRef.current);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    const tick = setInterval(flush, 5000);
    const beat = setInterval(() => { if (document.visibilityState === 'visible') heartbeat(uid, code); }, 60000);
    return () => {
      flush();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      clearInterval(tick);
      clearInterval(beat);
    };
  }, [sid, uid, code]); // eslint-disable-line react-hooks/exhaustive-deps

  useWakeLock(!!sid && !summary);

  /* Phase changes are written by the phones in the session, taking turns by uid 1.5 s apart: the first
     writes at once, the next only if the change has not shown up by then (the effect re-runs and drops its
     timer when it does). One write instead of every phone racing the same transaction, which still guards
     against a double write. Only with a measured clock, so a phone that is minutes ahead never ends a phase
     early for everyone. */
  const stored = c && c.phase;
  const writers = useRef([]);
  useEffect(() => {
    if (!sid || !c || c.sessionId !== sid || !clockMeasured()) return undefined;
    const target = st.live ? st.phase : 'idle';
    if (target === stored) return undefined;
    const write = () => advancePhase(code, sid, target).catch(() => { /* the next phone will */ });
    const turn = writers.current.indexOf(uid);
    const wait = (turn === -1 ? writers.current.length : turn) * 1500;
    if (!wait) { write(); return undefined; }
    const timer = setTimeout(write, wait);
    return () => clearTimeout(timer);
  }, [sid, stored, st.live, st.phase, clockOk]); // eslint-disable-line react-hooks/exhaustive-deps

  /* The end of this phone's session, once: the visible minutes not added yet go to today, and the member is
     back to idle. */
  function settle() {
    flushRef.current();
    done.current = true;
    const { studyMin, breakMin, tally } = closeTally(sid, tallyRef.current || readTally(sid));
    const at = new Date();
    markStatus(uid, code, 'idle');
    addSessionMinutes(uid, { studyMin, breakMin }, at).catch(() => { /* saved on the device; the score follows later */ });
    return { at, tally };
  }

  /* …then the summary opens over the finished ring. `natural` when the session ran out; false for "End session". */
  function finish(natural) {
    if (done.current) return;
    const { at, tally } = settle();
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

  /* Leaving the page while the session runs (the back button) ends it for this phone, as "End session"
     does. A reload does not get here: the page is not unmounted, and the count carries on after it. */
  const leaveRef = useRef(null);
  leaveRef.current = () => { if (sid && !done.current) settle(); };
  useEffect(() => () => leaveRef.current(), []);

  /* The session is over: its time ran out (or the circle moved on). */
  useEffect(() => {
    if (sid && clockOk && (!st.live || st.sessionId !== sid)) finish(true);
  }, [sid, clockOk, st.live, st.sessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Members in join order, with what the others see. */
  const people = ((c && c.members) || [])
    .map((id) => members.docs.find((m) => m.id === id))
    .filter(Boolean)
    .map((m) => {
      const status = memberStatus(m, now, st);
      const name = m.name || '';
      return { id: m.id, name, you: m.id === uid, initial: initialOf(name), status, label: `${name} · ${t(STATUS_WORD[status])}` };
    });

  // The turn order for phase writes, from the last moment the session was live (at its end everyone reads idle).
  if (st.live) writers.current = people.filter((p) => p.status === 'focus' || p.status === 'break').map((p) => p.id).sort();

  /* Toasts when someone else leaves or comes back. */
  const statusKey = people.map((p) => p.id + ':' + p.status).join('|');
  const prevStatus = useRef(null);
  useEffect(() => {
    if (!sid) return;
    const prev = prevStatus.current;
    prevStatus.current = Object.fromEntries(people.map((p) => [p.id, p.status]));
    if (!prev || done.current) return;
    for (const p of people) {
      if (p.you || !(p.id in prev)) continue;
      if (prev[p.id] !== 'left' && p.status === 'left') toast(t('left_toast', { name: p.name }), 'left');
      if (prev[p.id] === 'left' && (p.status === 'focus' || p.status === 'break')) toast(t('back_toast', { name: p.name }), 'focus');
    }
  }, [statusKey, sid]); // eslint-disable-line react-hooks/exhaustive-deps

  /* A completed session counts once for the circle's week. The phones take the same turns as for the
     phase; a phone that finds it already counted does nothing, and one that leaves the summary before its
     turn counts at once (the transaction still keeps it to one). */
  const counted = !!(summary && week.data && Array.isArray(week.data.countedSessions)
    && week.data.countedSessions.includes(summary.sessionId));
  const countLater = useRef(null);
  useEffect(() => {
    countLater.current = null;
    if (!summary || !summary.natural || counted) return undefined;
    const count = () => {
      countLater.current = null;
      countSession(code, summary.weekId, summary.sessionId).catch(() => { /* the next phone will */ });
    };
    const turn = writers.current.indexOf(uid);
    const wait = (turn === -1 ? writers.current.length : turn) * 1500;
    if (!wait) { count(); return undefined; }
    countLater.current = count;
    const timer = setTimeout(count, wait);
    return () => clearTimeout(timer);
  }, [summary, counted]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (countLater.current) countLater.current(); }, []);

  /* The ring redraws only when a dot lights or a member changes, not with every second of the countdown. */
  const focusMin = (c && c.focusMin) || 50;
  const dots = Math.max(60, Math.round(focusMin * 6)); // one dot per 10 s of focus: 300 for 50 min, 150 for 25
  const lit = Math.floor(st.progress * dots);
  const ringSize = Math.min(360, stageWidth);
  const ringPhase = st.live ? st.phase : 'idle';
  const membersKey = people.map((p) => p.id + p.status + p.initial + p.label).join('|');
  const ring = useMemo(
    () => <DotRing size={ringSize} dots={dots} phase={ringPhase} progress={lit / dots} members={people} memberSize={ringSize < 320 ? 40 : 46} />,
    [ringSize, dots, ringPhase, lit, membersKey], // eslint-disable-line react-hooks/exhaustive-deps
  );

  if (summary) {
    return (
      <div className="session is-done">
        <div className="session-stage" ref={stageRef}>
          <div className="session-dial" style={{ inlineSize: ringSize, blockSize: ringSize }}>
            <DotRing
              size={ringSize} dots={dots} phase={summary.phase} progress={summary.progress}
              members={people} memberSize={ringSize < 320 ? 40 : 46}
            />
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
          {ring}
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
        onConfirm={() => { setConfirmEnd(false); finish(false); }} onCancel={() => setConfirmEnd(false)}
      />
    </div>
  );
}
