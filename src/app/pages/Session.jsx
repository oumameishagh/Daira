/* Session /circle/:code/session (brief §19), full screen. The timer is worked out from the circle's
   startedAt at server time, never counted locally, so every phone shows the same time. Page Visibility
   tells the others when someone leaves; the Screen Wake Lock keeps the screen on. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, ConfirmSheet, DotRing, Loader, useToast } from '../../ui/index.js';
import { useT } from '../../i18n/app.js';
import { advancePhase, enterSession, heartbeat, markLeft, markStatus } from '../../firebase/api.js';
import { clockMeasured, onClockChange } from '../../firebase/clock.js';
import { isCode } from '../../lib/code.js';
import { getUser } from '../../lib/prefs.js';
import { sessionState } from '../../lib/session.js';
import { navigate } from '../../router.jsx';
import { initialOf, useCollection, useDocData, useSessionNow, useWidth } from '../hooks.js';
import { memberStatus } from '../presence.js';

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

  /* The session this page shows: the first one seen live. */
  const [sid, setSid] = useState(null);
  useEffect(() => { if (st.live && !sid) setSid(st.sessionId); }, [st.live, st.sessionId, sid]);

  /* Nothing to show (not a member, or no session running once the clock is trusted): back to the circle. */
  useEffect(() => {
    if (!circle.ready || done.current) return;
    if (!c || !isMember || (!sid && clockOk && !st.live)) navigate(`/circle/${code}`, { replace: true });
  }, [circle.ready, c, isMember, sid, clockOk, st.live, code]);

  /* Opened directly (not from the circle page): measure the clock before anything else. */
  useEffect(() => { if (isMember && !clockMeasured()) heartbeat(uid, code); }, [isMember, uid, code]);

  /* In the session: status = phase, then follow the page's visibility; a heartbeat while visible. */
  const phaseRef = useRef(st.phase);
  phaseRef.current = st.phase;
  useEffect(() => {
    if (!sid) return undefined;
    const visible = document.visibilityState === 'visible';
    enterSession(uid, code, { sessionId: sid, status: visible ? phaseRef.current : 'left', name: user.name });
    const onVisibility = () => {
      if (done.current) return;
      if (document.visibilityState === 'hidden') markLeft(uid, code);
      else markStatus(uid, code, phaseRef.current);
    };
    document.addEventListener('visibilitychange', onVisibility);
    const beat = setInterval(() => { if (document.visibilityState === 'visible') heartbeat(uid, code); }, 60000);
    return () => { document.removeEventListener('visibilitychange', onVisibility); clearInterval(beat); };
  }, [sid, uid, code]);

  useWakeLock(!!sid);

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
    if (!wait) { write(); return undefined; } // now, not on a timer: at the end this page is about to close
    const timer = setTimeout(write, wait);
    return () => clearTimeout(timer);
  }, [sid, stored, st.live, st.phase, clockOk]); // eslint-disable-line react-hooks/exhaustive-deps

  function finish() {
    if (done.current) return;
    done.current = true;
    markStatus(uid, code, 'idle');
    // Issue #14 adds the minutes, the circle's +1 and the summary sheet here.
    navigate(`/circle/${code}`, { replace: true });
  }

  /* The session is over: its time ran out (or the circle moved on). */
  useEffect(() => {
    if (sid && clockOk && (!st.live || st.sessionId !== sid)) finish();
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
    if (!prev) return;
    for (const p of people) {
      if (p.you || !(p.id in prev)) continue;
      if (prev[p.id] !== 'left' && p.status === 'left') toast(t('left_toast', { name: p.name }), 'left');
      if (prev[p.id] === 'left' && (p.status === 'focus' || p.status === 'break')) toast(t('back_toast', { name: p.name }), 'focus');
    }
  }, [statusKey, sid]); // eslint-disable-line react-hooks/exhaustive-deps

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
        onConfirm={() => { setConfirmEnd(false); finish(); }} onCancel={() => setConfirmEnd(false)}
      />
    </div>
  );
}
