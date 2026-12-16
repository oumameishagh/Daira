/* My week /week (brief §21): the week's balance wheel, its score against your own best week (never anyone
   else's), the streak, and the circles' challenges. /week?demo=1 shows a sample week instead: built on the
   device, no account needed, no Firebase call, never mixed with real data. */
import { useEffect, useMemo, useState } from 'react';
import { Button, Card, Chip, FieldError, FormingRing, Icon, Loader, MiniWheel, ProgressBar, Ripple } from '../../ui/index.js';
import { fmtDate, fmtDateRange, useT, weekdayLabels } from '../../i18n/app.js';
import { intlLocale, useLang } from '../../i18n/index.jsx';
import { getUser, rippledFor, setRippled } from '../../lib/prefs.js';
import { weekView } from '../../lib/score.js';
import { dayKey, parseDayKey, weekKeys } from '../../lib/time.js';
import { DEFAULT_WEEKLY_GOAL, GOALS, cleanGoals } from '../goals.js';
import { useNow } from '../hooks.js';
import { useCircleWeek, useDays, useMyCircles, useProfile, useRecords } from '../data.js';
import { demoWeek } from '../demo.js';

function ChallengeRow({ name, done, goal, href }) {
  return (
    <Card as={href ? 'a' : undefined} href={href} className={href ? 'card-link challenge-row' : 'challenge-row'}>
      <ProgressBar label={name} value={done} max={goal} />
    </Card>
  );
}

/* A circle's challenge, listened to only for this row. */
function LiveChallenge({ circle, weekId }) {
  const week = useCircleWeek(circle.id, weekId);
  const done = (week.data && week.data.sessionsDone) || 0;
  return <ChallengeRow name={circle.name} done={done} goal={circle.weeklyGoal || DEFAULT_WEEKLY_GOAL} href={`/circle/${circle.id}`} />;
}

/* One ripple of dots around the score when this week beats the best: once per week (every visit in the
   demo). Mounted when the best is beaten, so it decides then, once, whether this week has rippled yet. */
function BestRipple({ weekId, demo }) {
  const [play] = useState(() => demo || !rippledFor(weekId));
  useEffect(() => { if (!demo) setRippled(weekId); }, [weekId, demo]);
  return play ? <Ripple dots={56} size={150} /> : null;
}

function DailyProgress({ t, lang, view }) {
  const labels = useMemo(() => weekdayLabels(lang), [lang]);
  return (
    <Card as="section" className="week-streak-card week-daily-card" aria-labelledby="week-daily">
      <header>
        <h2 className="card-title" id="week-daily">{t('weekly_daily')}</h2>
        <p className="page-sub">{t('weekly_points')}</p>
      </header>
      <ol className="week-days">
        {view.keys.map((key, i) => {
          const state = view.dayStates[i];
          const score = view.dayScores[i];
          const recorded = state === 'recorded';
          const detail = recorded ? t('week_day_score', { n: score }) : t('week_' + state);
          return (
            <li key={key} className={'week-day is-' + state}>
              <span className="sr-only">{fmtDate(lang, parseDayKey(key), { weekday: 'long' })} · {detail}</span>
              <span aria-hidden="true">{labels[i]}</span>
              <span className="week-day-track" aria-hidden="true">
                {recorded ? <i style={{ blockSize: `${score * 25}%` }} /> : null}
              </span>
              <bdi dir="ltr" className="week-day-value" aria-hidden="true">{recorded ? `${score}/4` : '–'}</bdi>
            </li>
          );
        })}
      </ol>
      <div className="week-legend" aria-hidden="true">
        {['recorded', 'unrecorded', 'upcoming'].map((state) => (
          <span key={state}><i className={'is-' + state} />{t('week_' + state)}</span>
        ))}
      </div>
    </Card>
  );
}

function WeekBody({ view, demo, fromDemo, challenges }) {
  const t = useT();
  const { lang } = useLang();
  const { keys } = view;

  const percent = new Intl.NumberFormat(intlLocale(lang), { style: 'percent' });
  const range = fmtDateRange(lang, parseDayKey(keys[0]), parseDayKey(keys[6]), { day: 'numeric', month: 'long' });
  return (
    <div className="week">
      <header className="week-head">
        {demo ? <Chip className="week-sample">{t('sample')}</Chip> : null}
        <h1 className="page-title">{t('week_title')}</h1>
        <p className="page-sub"><bdi>{range}</bdi></p>
      </header>

      {view.empty ? (
        <section className="empty-state week-empty">
          <FormingRing dots={96} size={82} sukun={false} />
          <p className="page-sub">{t('week_empty')}</p>
          <Button variant="secondary" href="/home">{t('tab_home')}</Button>
        </section>
      ) : (
        <div className="week-grid">
          <Card as="section" className="week-wheel-card" aria-labelledby="week-balance">
            <div><h2 className="card-title" id="week-balance">{t('weekly_balance')}</h2><p className="page-sub">{t('weekly_percent')}</p></div>
            <div className="week-wheel-body">
              <MiniWheel values={view.averages} dots={192} size={146} />
              <ul className="week-categories">
                {GOALS.map((g) => (
                  <li className={`week-category is-${g.cls}`} key={g.key}>
                    <div><span className="goal-icon-tile"><Icon name={g.icon} size={17} /></span>{t(g.label)}</div>
                    <bdi>{percent.format(view.averages[g.key])}</bdi>
                    <ProgressBar value={view.averages[g.key]} max={1} showValue={false} aria-label={t(g.label)} />
                  </li>
                ))}
              </ul>
            </div>
          </Card>

          <Card as="section" className="week-score-card" aria-labelledby="week-achievements">
            <h2 className="card-title" id="week-achievements">{t('week_achievements')}</h2>
            <div className="week-score">
              {view.newBest ? <BestRipple key={view.weekId} weekId={view.weekId} demo={demo} /> : null}
              <bdi className="week-score-value" dir="ltr">{view.score}/28</bdi>
            </div>
            <p className="week-best">
              {view.best === null ? t('best_none') : <>{t('best')} <bdi>{view.best}/28</bdi></>}
            </p>
            {view.newBest ? <Chip tone="primary">{t('new_best')}</Chip> : null}
            <div className="week-streak-card">
              <p className="card-title">{view.streak ? t('streak', { n: view.streak }) : t('week_streak_empty')}</p>
              {view.streak ? <span className="streak-lights" aria-hidden="true">
                {Array.from({ length: Math.min(7, view.streak) }, (_, i) => <i key={i} />)}
              </span> : null}
              <p className="page-sub">{t('streak_explainer')}</p>
            </div>
          </Card>
          <DailyProgress t={t} lang={lang} view={view} />
        </div>
      )}

      {challenges.length ? (
        <section className="week-section" aria-labelledby="challenges">
          <h2 id="challenges" className="section-title">{t('challenges')}</h2>
          <ul className="card-list">
            {challenges.map((row) => <li key={row.key}>{row.node}</li>)}
          </ul>
        </section>
      ) : null}
      {demo ? <div><Button variant="secondary" href={fromDemo ? '/demo' : '/'}>{t(fromDemo ? 'demo_again' : 'back')}</Button></div> : null}
    </div>
  );
}

function WeekDemo({ fromDemo }) {
  const now = useNow(60000);
  const today = dayKey(now);
  const demo = useMemo(() => demoWeek(today), [today]);
  const view = weekView(demo);
  const challenges = demo.circles.map((c) => ({
    key: c.id, node: <ChallengeRow name={c.name} done={c.sessionsDone} goal={c.weeklyGoal} />,
  }));
  return <WeekBody view={view} demo fromDemo={fromDemo} challenges={challenges} />;
}

function WeekLive({ uid }) {
  const t = useT();
  const { lang } = useLang();
  const now = useNow(60000);
  const today = dayKey(now);
  const monday = weekKeys(today)[0];
  const profile = useProfile(uid);
  const records = useRecords(uid);
  const days = useDays(uid, monday);
  const circles = useMyCircles(uid);

  if (profile.error || records.error || days.error) return <FieldError>{t('net_err')}</FieldError>;
  if (!profile.ready || !records.ready || !days.ready) {
    return <div className="center-block"><Loader label={t('loading')} /></div>;
  }
  const view = weekView({
    today,
    days: Object.fromEntries(days.data.map((d) => [d.id, d])),
    goals: cleanGoals(profile.data && profile.data.goals),
    records: records.data || {},
  });
  const challenges = circles.data
    .slice()
    .sort((a, b) => String(a.name).localeCompare(String(b.name), lang))
    .map((c) => ({ key: c.id, node: <LiveChallenge circle={c} weekId={view.weekId} /> }));
  return <WeekBody view={view} challenges={challenges} />;
}

export default function Week({ query }) {
  const user = getUser();
  if (query.get('demo') === '1' || !user) return <WeekDemo fromDemo={query.get('from') === 'demo'} />;
  return <WeekLive uid={user.uid} />;
}
