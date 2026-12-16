/* Circle /circle/:code (brief §18): the ring of members, this week's challenge, the session length and
   Start. Everyone on this page follows a session that starts while they are here. */
import { useEffect, useRef, useState } from 'react';
import {
  Avatar, Button, Card, CodeChip, ConfirmSheet, DotRing, Icon, LiveBadge, Loader, ProgressBar, SegmentedControl, useToast,
} from '../../ui/index.js';
import { useT } from '../../i18n/app.js';
import { CircleError, heartbeat, joinCircle, leaveCircle, startSession } from '../../firebase/api.js';
import { serverNow } from '../../firebase/clock.js';
import { USE_EMULATOR } from '../../firebase/init.js';
import { isCode } from '../../lib/code.js';
import { getUser } from '../../lib/prefs.js';
import { sessionState } from '../../lib/session.js';
import { isoWeekId } from '../../lib/time.js';
import { navigate } from '../../router.jsx';
import { PATTERNS, cleanGoals, patternOf } from '../goals.js';
import { useCollection, useDocData, useSessionNow, useWidth } from '../hooks.js';
import { initialOf } from '../../lib/names.js';
import { memberStatus } from '../presence.js';
import { shareText } from '../share.js';

/* ?quick=1, in dev and emulator builds only: a 30 s focus and 15 s break, for the end-to-end tests. */
const QUICK_ALLOWED = import.meta.env.DEV || USE_EMULATOR;
const QUICK = { focusMin: 0.5, breakMin: 0.25 };
const PATTERN_OPTIONS = PATTERNS.map((p) => ({ value: p.value, label: p.value }));
const STATUS_WORD = { focus: 'focus', break: 'break', left: 'status_left', offline: 'status_offline', idle: 'status_idle' };

/* "More options": a one-item menu. Escape or a tap elsewhere closes it, and focus returns to the button. */
function MoreMenu({ t, onLeave }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const btnRef = useRef(null);
  const itemRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    if (itemRef.current) itemRef.current.focus();
    const away = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    const key = (e) => {
      if (e.key === 'Escape') { setOpen(false); if (btnRef.current) btnRef.current.focus(); }
      if (e.key === 'Tab') setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key); };
  }, [open]);

  return (
    <div className="more" ref={wrapRef}>
      <button
        type="button" className="icon-link more-btn" ref={btnRef} aria-label={t('more')}
        aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
      >
        <Icon name="dots-vertical" />
      </button>
      {open ? (
        <div className="more-menu" role="menu">
          <button
            type="button" role="menuitem" className="more-item" ref={itemRef}
            onClick={() => { if (btnRef.current) btnRef.current.focus(); setOpen(false); onLeave(); }}
          >
            {t('leave_circle')}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/* Someone who is not in this circle (a code typed in the address bar, or just after leaving). */
function NotMember({ t, circle, code, user }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  async function join() {
    setBusy(true);
    setErr(null);
    try {
      await joinCircle(user.uid, code, user.name);
    } catch (e) {
      setErr(e instanceof CircleError ? e.key : 'net_err');
      setBusy(false);
    }
  }
  return (
    <div className="circle-away">
      <a className="icon-link" href="/home" aria-label={t('back')}><Icon name="arrow-back" /></a>
      <h1 className="page-title">{circle.name}</h1>
      <CodeChip code={code} />
      <Button block onClick={join} disabled={busy}>{t('join_action')}</Button>
      {err ? <p className="dr-field-error" role="alert"><span className="dr-err-dot" aria-hidden="true" />{t(err)}</p> : null}
    </div>
  );
}

export default function Circle({ params, query }) {
  const t = useT();
  const toast = useToast();
  const code = String(params.code || '').toUpperCase();
  const user = getUser();
  const uid = user && user.uid;
  const quick = QUICK_ALLOWED && query.get('quick') === '1';

  const circle = useDocData(isCode(code) ? ['circles', code] : null);
  const c = circle.data;
  const isMember = !!(c && uid && (c.members || []).includes(uid));
  const members = useCollection(isMember ? ['circles', code, 'members'] : null);
  const weekId = isoWeekId(new Date());
  const week = useDocData(isMember ? ['circles', code, 'weeks', weekId] : null);
  const profile = useDocData(uid ? ['users', uid] : null);
  const [pattern, setPattern] = useState(null); // null: the user's own default, until they pick one here
  const length = patternOf(pattern || cleanGoals(profile.data && profile.data.goals).pattern);

  const now = useSessionNow(c);
  const st = sessionState(c, now);
  const [ringRef, ringWidth] = useWidth(320);
  const [busy, setBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);

  /* Presence: present on arrival, then a heartbeat every minute and whenever the page is shown again. */
  useEffect(() => {
    if (!isMember) return undefined;
    heartbeat(uid, code, { here: true, name: user.name });
    const id = setInterval(() => heartbeat(uid, code), 60000);
    const onShow = () => { if (document.visibilityState === 'visible') heartbeat(uid, code); };
    document.addEventListener('visibilitychange', onShow);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onShow); };
  }, [isMember, uid, code]);

  /* A session that starts while this page is open takes everyone here to it. One already running when the
     page opened waits for "Join the session". Compared in server time: the opening moment is the phone's
     own clock plus the offset the first heartbeat measured. */
  const openedAt = useRef(Date.now());
  useEffect(() => {
    if (!isMember || !st.live || leaving) return;
    const openedServer = openedAt.current + (serverNow() - Date.now());
    if (st.startedAt == null || st.startedAt >= openedServer - 1500) navigate(`/circle/${code}/session`); // 1.5 s: clock error
  }, [isMember, st.live, st.sessionId, st.startedAt, leaving, code]);

  async function share() {
    if ((await shareText(t('share_text', { code }))) === 'copied') toast(t('copied'), 'focus');
  }

  async function start() {
    if (busy) return;
    setBusy(true);
    try {
      await startSession(code, quick ? QUICK : { focusMin: length.focusMin, breakMin: length.breakMin });
      navigate(`/circle/${code}/session`); // ours, or the one someone started a moment before
    } catch (e) {
      toast(t(e instanceof CircleError ? e.key : 'net_err'), 'left');
      setBusy(false);
    }
  }

  async function leave() {
    setLeaving(true);
    try {
      await leaveCircle(uid, code);
      navigate('/home', { replace: true });
    } catch {
      toast(t('net_err'), 'left');
      setLeaving(false);
    }
  }

  if (!isCode(code) || (circle.ready && !c && !circle.error)) {
    return (
      <div className="circle-away">
        <a className="icon-link" href="/home" aria-label={t('back')}><Icon name="arrow-back" /></a>
        <p className="page-sub" role="alert">{t('no_circle')}</p>
      </div>
    );
  }
  if (circle.error) return <p className="dr-field-error" role="alert"><span className="dr-err-dot" aria-hidden="true" />{t('net_err')}</p>;
  if (!circle.ready || !c) return <div className="center-block"><Loader label={t('loading')} /></div>;
  if (!isMember && !leaving) return <NotMember t={t} circle={c} code={code} user={user} />;

  /* Members in join order; a member document of someone no longer in `members` is ignored. */
  const people = (c.members || [])
    .map((id) => members.docs.find((m) => m.id === id))
    .filter(Boolean)
    .map((m) => {
      const status = memberStatus(m, now, st);
      const name = m.name || '';
      return { id: m.id, name, you: m.id === uid, initial: initialOf(name), status, label: `${name} · ${t(STATUS_WORD[status])}` };
    });
  const done = (week.data && week.data.sessionsDone) || 0;
  const goal = c.weeklyGoal || 10;
  const ringSize = Math.min(340, ringWidth);

  return (
    <div className="circle">
      <header className="circle-bar">
        <a className="icon-link" href="/home" aria-label={t('back')}><Icon name="arrow-back" /></a>
        <h1 className="circle-name">{c.name}</h1>
        <CodeChip code={code} onShare={share} shareLabel={t('share')} />
        <MoreMenu t={t} onLeave={() => setConfirmLeave(true)} />
      </header>

      <div className="circle-ring" ref={ringRef}>
        <DotRing
          size={ringSize} dots={300} phase={st.live ? st.phase : 'idle'} progress={st.progress}
          members={people} memberSize={ringSize < 300 ? 38 : 44}
        >
          {st.live ? <span className="circle-ring-phase">{t(st.phase)}</span> : null}
        </DotRing>
      </div>

      <Card className="challenge">
        <p className="challenge-text">{t('this_week', { n: done, goal })}</p>
        <ProgressBar value={done} max={goal} aria-label={t('this_week', { n: done, goal })} />
      </Card>

      {st.live ? (
        <LiveBadge active className="circle-live">{t('session_live')}</LiveBadge>
      ) : (
        <div className="circle-length">
          <span className="settings-label">{t('session_pattern')}</span>
          <SegmentedControl options={PATTERN_OPTIONS} value={length.value} onChange={setPattern} label={t('session_pattern')} className="settings-seg" />
        </div>
      )}

      <section className="circle-members" aria-labelledby="circle-members">
        <h2 id="circle-members" className="section-title">{t('members')}</h2>
        <ul className="member-list">
          {people.map((p) => (
            <li key={p.id} className="member-row">
              <Avatar initial={p.initial} size={36} />
              <bdi className="member-name">{p.you ? t('member_you', { name: p.name }) : p.name}</bdi>
              <span className={'member-status is-' + p.status}>
                <span className="member-status-dot" aria-hidden="true" />
                {t(STATUS_WORD[p.status])}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="circle-cta">
        {st.live ? (
          <Button block onClick={() => navigate(`/circle/${code}/session`)}>{t('join_session')}</Button>
        ) : (
          <Button block onClick={start} disabled={busy}>{t('start')}</Button>
        )}
      </div>

      <ConfirmSheet
        open={confirmLeave} title={t('leave_circle')} text={t('leave_confirm')} busy={leaving}
        confirmLabel={t('leave_action')} cancelLabel={t('cancel')}
        onConfirm={leave} onCancel={() => { if (!leaving) setConfirmLeave(false); }}
      />
    </div>
  );
}
