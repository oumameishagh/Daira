/* Home /home: greeting, today's balance, my circles (brief §16). */
import { useEffect, useRef, useState } from 'react';
import { Avatar, Button, Card, CodeChip, FieldError, Icon, LiveBadge, Loader, MiniWheel, ProgressBar } from '../../ui/index.js';
import { LivingCircle } from '../../ui/LivingCircle.jsx';
import { navigate } from '../../router.jsx';
import { fmtDuration, useT } from '../../i18n/app.js';
import { intlLocale, useLang } from '../../i18n/index.jsx';
import { getUser } from '../../lib/prefs.js';
import { dayKey, isoWeekId } from '../../lib/time.js';
import { breakTargetMin, dayFractions, dayPoints } from '../../lib/score.js';
import { sessionState } from '../../lib/session.js';
import { serverNow } from '../../firebase/clock.js';
import { DEFAULT_WEEKLY_GOAL, GOALS, cleanGoals, patternOf } from '../goals.js';
import { useInView, useMyName, useNow } from '../hooks.js';
import { useCircleWeek, useDay, useMembers, useMyCircles, useProfile } from '../data.js';
import { initialOf } from '../../lib/names.js';
import { orderedMembers, studyingCount } from '../presence.js';
import CheckinSheet from '../sheets/CheckinSheet.jsx';
import CreateJoinSheet from '../sheets/CreateJoinSheet.jsx';

/* "Study 2h10 / 3h": what today reached next to the goal, for each of the four goals. */
function goalLines(lang, d, goals) {
  const dur = (min) => fmtDuration(lang, min);
  const hours = (h) => (typeof h === 'number' ? dur(h * 60) : '—');
  return {
    study: `${dur(d.studyMin)} / ${dur(goals.studyH * 60)}`,
    breaks: d.studyMin > 0 ? `${dur(d.breakMin)} / ${dur(breakTargetMin(d.studyMin))}` : dur(d.breakMin),
    sleep: `${hours(d.sleepH)} / ${hours(goals.sleepH)}`,
    phoneFree: `${hours(d.phoneFreeH)} / ${hours(goals.phoneFreeH)}`,
  };
}

function TodayCard({ t, lang, day, goals, cardRef }) {
  const d = day || {};
  const { score } = dayPoints(d, goals);
  const lines = goalLines(lang, d, goals);
  const fractions = dayFractions(d, goals);
  return (
    <Card as="a" href="/week" className="card-link today-card" ref={cardRef}>
      <div className="balance-head">
        <h2>{t('balance_today')}</h2>
        <span className="balance-week">{t('tab_week')} <Icon name="arrow-forward" size={17} /></span>
      </div>
      <div className="balance-overview">
        <MiniWheel values={fractions} dots={96} size={103}>
          <bdi className="today-score" dir="ltr">{score}/4</bdi>
        </MiniWheel>
        <span>{t('balance_points')}</span>
      </div>
      <ul className="balance-goals">
        {GOALS.map((g) => (
          <li key={g.key} className={`balance-goal is-${g.cls}`}>
            <div><span className="goal-icon-tile"><Icon name={g.icon} size={17} /></span><span>{t(g.label)}</span></div>
            <bdi>{lines[g.key]}</bdi>
            <ProgressBar value={fractions[g.key]} max={1} showValue={false} aria-label={t(g.label)} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* One circle: listens to its members and this week's challenge only while the card is on screen. */
function CircleCard({ t, circle, weekId, now }) {
  const [ref, inView] = useInView();
  const members = useMembers(inView ? circle.id : null);
  const week = useCircleWeek(inView ? circle.id : null, weekId);
  const session = sessionState(circle, now); // a session nobody ended has simply run out
  const live = session.live;
  const current = orderedMembers(circle.members, members.data);
  const studying = studyingCount(current, now, session);
  const done = (week.data && week.data.sessionsDone) || 0;
  const goal = circle.weeklyGoal || DEFAULT_WEEKLY_GOAL;
  return (
    <Card as="a" href={`/circle/${circle.id}`} className="card-link circle-card" ref={ref}>
      <div className="circle-card-head">
        <span className="card-title">{circle.name}</span>
        <CodeChip code={circle.id} />
      </div>
      <div className="circle-card-row">
        <span className="member-dots" aria-hidden="true">
          {current.slice(0, 5).map((m) => <Avatar key={m.id} initial={initialOf(m.name)} size={24} />)}
        </span>
        <LiveBadge active={live}>{live ? (studying ? t('studying_now', { n: studying }) : t('session_live')) : t('idle')}</LiveBadge>
      </div>
      <ProgressBar value={done} max={goal} aria-label={t('this_week', { n: done, goal })} />
    </Card>
  );
}

/* After 19:00, until today's two answers are in (brief §16). */
const CHECKIN_HOUR = 19;
const checkedIn = (d) => !!d && typeof d.sleepH === 'number' && typeof d.phoneFreeH === 'number';

function CheckinCard({ t, onOpen }) {
  return (
    <Card className="checkin-card">
      <div><h2 className="card-title">{t('checkin_title')}</h2><p className="page-sub">{t('reflection_intro')}</p></div>
      <Button variant="secondary" onClick={onOpen}>{t('checkin_cta')}</Button>
    </Card>
  );
}

function FocusCard({ t, length, onStart, onOpen, ready }) {
  return (
    <section className="focus-card" aria-labelledby="focus-title">
      <div className="focus-copy">
        <span className="focus-label"><Icon name="users" size={16} />{t('living_title')}</span>
        <h2 id="focus-title">{t('focus_title')}</h2>
        <p>{t('focus_intro')}</p>
        <Button onClick={onStart} disabled={!ready} icon="play">{t('focus_open')}</Button>
      </div>
      <div className="focus-dial">
        <LivingCircle phase="focus">
          <bdi className="focus-time" dir="ltr">{length.focusMin}:00</bdi>
          <span>{t('break_minutes', { n: length.breakMin })}</span>
        </LivingCircle>
      </div>
      <div className="focus-links">
        <Button variant="text" icon="plus" onClick={() => onOpen('create')}>{t('create')}</Button>
        <Button variant="text" icon="key" onClick={() => onOpen('join')}>{t('join')}</Button>
      </div>
    </section>
  );
}

export default function Home({ query }) {
  const t = useT();
  const { lang } = useLang();
  const user = getUser();
  const uid = user && user.uid;
  const now = useNow(60000);
  const today = dayKey(now);
  const weekId = isoWeekId(now);
  const profile = useProfile(uid);
  const day = useDay(uid, today);
  const circles = useMyCircles(uid);
  const [sheet, setSheet] = useState(null);
  const requestedCreate = query.get('create') === '1';
  const [checkin, setCheckin] = useState(false);
  const todayRef = useRef(null);
  const circlesRef = useRef(null);
  const focusToday = useRef(false);
  // After a check-in its card is gone: focus goes to the Today card, which now shows the answers.
  useEffect(() => {
    if (checkin || !focusToday.current) return;
    focusToday.current = false;
    if (todayRef.current) todayRef.current.focus({ preventScroll: true });
  }, [checkin]);

  const name = useMyName(uid, profile);
  const goals = cleanGoals(profile.data && profile.data.goals);
  const list = circles.data.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), lang));

  const date = new Intl.DateTimeFormat(intlLocale(lang), { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  const greeting = now.getHours() < 18 ? 'greet_morning' : 'greet_evening';
  function openFocus() {
    if (!list.length) setSheet('create');
    else if (list.length === 1) navigate(`/circle/${list[0].id}`);
    else circlesRef.current?.focus();
  }

  return (
    <div className="home">
      <header className="greeting-row">
        <div>
          <p className="home-date"><bdi>{date}</bdi></p>
          <h1 className="greeting">{t(greeting, { name: `\u2068${name}\u2069` })}</h1>
          <p className="page-sub">{t('home_intro')}</p>
        </div>
        <Avatar initial={initialOf(name)} size={46} />
      </header>

      <div className="home-grid">
        <div className="home-focus">
          <FocusCard t={t} length={patternOf(goals.pattern)} onStart={openFocus} onOpen={setSheet} ready={circles.ready && !circles.error} />
          <section className="home-section" aria-labelledby="my-circles">
            <h2 id="my-circles" ref={circlesRef} tabIndex={-1} className="section-title">{t('my_circles')}</h2>
            {!circles.ready ? (
              <div className="skeleton-row"><Loader label={t('loading')} /></div>
            ) : circles.error ? (
              <FieldError>{t('net_err')}</FieldError>
            ) : list.length ? (
              <ul className="card-list">
                {list.map((c) => <li key={c.id}><CircleCard t={t} circle={c} weekId={weekId} now={serverNow()} /></li>)}
              </ul>
            ) : (
              <Card className="circles-empty">
                <span className="goal-icon-tile"><Icon name="users" size={21} /></span>
                <div><h3 className="card-title">{t('empty_title')}</h3><p className="page-sub">{t('empty_text')}</p></div>
              </Card>
            )}
          </section>
        </div>

        <div className="home-balance">
          {day.ready ? <TodayCard t={t} lang={lang} day={day.data} goals={goals} cardRef={todayRef} /> : (
            <div className="skeleton-row"><Loader label={t('loading')} /></div>
          )}
          {day.error ? <FieldError>{t('net_err')}</FieldError> : null}
          {now.getHours() >= CHECKIN_HOUR && day.ready && !day.error && !checkedIn(day.data) ? <CheckinCard t={t} onOpen={() => setCheckin(true)} /> : null}
        </div>
      </div>

      {sheet || requestedCreate ? <CreateJoinSheet tab={sheet || 'create'} onClose={() => {
        if (requestedCreate) navigate('/home', { replace: true });
        setSheet(null);
      }} /> : null}
      {checkin ? (
        <CheckinSheet
          uid={uid} day={day.data} goals={goals}
          onClose={(saved) => { focusToday.current = saved; setCheckin(false); }}
        />
      ) : null}
    </div>
  );
}
