/* Home /home: greeting, today's balance, my circles (brief §16). */
import { useEffect, useRef, useState } from 'react';
import { Avatar, Button, Card, CodeChip, FormingRing, Icon, LiveBadge, Loader, MiniWheel, ProgressBar } from '../../ui/index.js';
import { fmtDuration, useT } from '../../i18n/app.js';
import { useLang } from '../../i18n/index.jsx';
import { getUser } from '../../lib/prefs.js';
import { dayKey, isoWeekId } from '../../lib/time.js';
import { dayFractions, dayPoints } from '../../lib/score.js';
import { sessionState } from '../../lib/session.js';
import { serverNow } from '../../firebase/clock.js';
import { DEFAULT_WEEKLY_GOAL, GOALS, cleanGoals } from '../goals.js';
import { breakTargetMin } from '../../lib/score.js';
import { useCollection, useDocData, useInView, useNow } from '../hooks.js';
import { initialOf } from '../../lib/names.js';
import { studyingCount } from '../presence.js';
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
  return (
    <Card as="a" href="/week" className="card-link today-card" ref={cardRef}>
      <div className="today-body">
        <MiniWheel values={dayFractions(d, goals)} dots={150} size={96} label={`${score}/4`} />
        <bdi className="today-score">{score}/4</bdi>
        <ul className="dr-legend">
          {GOALS.map((g) => (
            <li key={g.key} className={'dr-legend-item is-' + g.cls}>
              <Icon name={g.icon} size={18} />
              <span className="dr-legend-label">{t(g.label)}</span>
              <bdi className="dr-legend-detail">{lines[g.key]}</bdi>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

/* One circle: listens to its members and this week's challenge only while the card is on screen. */
function CircleCard({ t, circle, weekId, now }) {
  const [ref, inView] = useInView();
  const members = useCollection(inView ? ['circles', circle.id, 'members'] : null);
  const week = useDocData(inView ? ['circles', circle.id, 'weeks', weekId] : null);
  const session = sessionState(circle, now); // a session nobody ended has simply run out
  const live = session.live;
  // Member docs of people still in the circle, in join order (a doc left behind by a failed leave is ignored).
  const current = (circle.members || []).map((id) => members.docs.find((m) => m.id === id)).filter(Boolean);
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
      <h2 className="card-title">{t('checkin_title')}</h2>
      <Button variant="secondary" onClick={onOpen}>{t('checkin_cta')}</Button>
    </Card>
  );
}

function CircleActions({ t, onOpen }) {
  return (
    <div className="two-buttons">
      <Button onClick={() => onOpen('create')}>{t('create')}</Button>
      <Button variant="secondary" onClick={() => onOpen('join')}>{t('join')}</Button>
    </div>
  );
}

export default function Home() {
  const t = useT();
  const { lang } = useLang();
  const user = getUser();
  const uid = user && user.uid;
  const now = useNow(60000);
  const today = dayKey(now);
  const weekId = isoWeekId(now);
  const profile = useDocData(uid ? ['users', uid] : null);
  const day = useDocData(uid ? ['users', uid, 'days', today] : null);
  const circles = useCollection(uid ? ['circles'] : null, uid ? ['members', 'array-contains', uid] : null);
  const [sheet, setSheet] = useState(null); // 'create' | 'join': which tab the sheet opens on
  const [checkin, setCheckin] = useState(false);
  const todayRef = useRef(null);
  const focusToday = useRef(false);
  // After a check-in its card is gone: focus goes to the Today card, which now shows the answers.
  useEffect(() => {
    if (checkin || !focusToday.current) return;
    focusToday.current = false;
    if (todayRef.current) todayRef.current.focus({ preventScroll: true });
  }, [checkin]);

  const name = (profile.data && profile.data.name) || (user && user.name) || '';
  const goals = cleanGoals(profile.data && profile.data.goals);
  const list = circles.docs.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), lang));

  return (
    <div className="home">
      <header className="greeting-row">
        <h1 className="greeting">{now.getHours() < 18 ? t('greet_morning', { name }) : t('greet_evening', { name })}</h1>
        <Avatar initial={initialOf(name)} size={36} />
      </header>

      <TodayCard t={t} lang={lang} day={day.data} goals={goals} cardRef={todayRef} />

      {now.getHours() >= CHECKIN_HOUR && day.ready && !checkedIn(day.data) ? <CheckinCard t={t} onOpen={() => setCheckin(true)} /> : null}

      {!circles.ready ? (
        <div className="center-block"><Loader label={t('loading')} /></div>
      ) : circles.error ? (
        <p className="dr-field-error" role="alert"><span className="dr-err-dot" aria-hidden="true" />{t('net_err')}</p>
      ) : list.length ? (
        <section className="home-section" aria-labelledby="my-circles">
          <h2 id="my-circles" className="section-title">{t('my_circles')}</h2>
          <ul className="card-list">
            {list.map((c) => <li key={c.id}><CircleCard t={t} circle={c} weekId={weekId} now={serverNow()} /></li>)}
          </ul>
          <CircleActions t={t} onOpen={setSheet} />
        </section>
      ) : (
        <section className="empty-state">
          <FormingRing dots={200} size={140} sukun={false} />
          <h2 className="section-title">{t('empty_title')}</h2>
          <p className="page-sub">{t('empty_text')}</p>
          <CircleActions t={t} onOpen={setSheet} />
        </section>
      )}

      {sheet ? <CreateJoinSheet tab={sheet} onClose={() => setSheet(null)} /> : null}
      {checkin ? (
        <CheckinSheet
          uid={uid} day={day.data} goals={goals}
          onClose={(saved) => { focusToday.current = saved; setCheckin(false); }}
        />
      ) : null}
    </div>
  );
}
