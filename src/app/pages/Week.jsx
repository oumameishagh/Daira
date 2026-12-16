/* My week /week (brief §21): the week's balance wheel, its score against your own best week (never anyone
   else's), the streak, and the circles' challenges. /week?demo=1 shows a sample week instead: built on the
   device, no account needed, no Firebase call, never mixed with real data. */
import { useEffect, useMemo, useState } from 'react';
import { Card, Chip, FormingRing, Loader, MiniWheel, ProgressBar, Ripple, StreakDots } from '../../ui/index.js';
import { fmtDateRange, useT, weekdayLabels } from '../../i18n/app.js';
import { useLang } from '../../i18n/index.jsx';
import { getUser, rippledFor, setRippled } from '../../lib/prefs.js';
import { weekView } from '../../lib/score.js';
import { dayKey, parseDayKey, weekKeys } from '../../lib/time.js';
import { DEFAULT_WEEKLY_GOAL, GOALS, cleanGoals } from '../goals.js';
import { useCollection, useDocData, useNow } from '../hooks.js';
import { demoWeek } from '../demo.js';

const pct = (v) => `${Math.round(v * 100)}%`;

function ChallengeRow({ name, done, goal, href }) {
  return (
    <Card as={href ? 'a' : undefined} href={href} className={href ? 'card-link challenge-row' : 'challenge-row'}>
      <ProgressBar label={name} value={done} max={goal} />
    </Card>
  );
}

/* A circle's challenge, listened to only for this row. */
function LiveChallenge({ circle, weekId }) {
  const week = useDocData(['circles', circle.id, 'weeks', weekId]);
  const done = (week.data && Number(week.data.sessionsDone)) || 0;
  return <ChallengeRow name={circle.name} done={done} goal={circle.weeklyGoal || DEFAULT_WEEKLY_GOAL} href={`/circle/${circle.id}`} />;
}

/* One ripple of dots around the score when this week beats the best: once per week (every visit in the
   demo). Mounted when the best is beaten, so it decides then, once, whether this week has rippled yet. */
function BestRipple({ weekId, demo }) {
  const [play] = useState(() => demo || !rippledFor(weekId));
  useEffect(() => { if (!demo) setRippled(weekId); }, [weekId, demo]);
  return play ? <Ripple dots={56} size={150} /> : null;
}

function WeekBody({ view, demo, challenges }) {
  const t = useT();
  const { lang } = useLang();
  const { keys } = view;

  const labels = Object.fromEntries(GOALS.map((g) => [g.key, t(g.label)]));
  const details = Object.fromEntries(GOALS.map((g) => [g.key, pct(view.averages[g.key])]));
  const range = fmtDateRange(lang, parseDayKey(keys[0]), parseDayKey(keys[6]), { day: 'numeric', month: 'long' });
  const days = useMemo(() => weekdayLabels(lang), [lang]);

  return (
    <div className="week">
      {demo ? <Chip className="week-sample">{t('sample')}</Chip> : null}
      <header className="week-head">
        <h1 className="page-title">{t('week_title')}</h1>
        <p className="page-sub"><bdi>{range}</bdi></p>
      </header>

      {view.empty ? (
        <section className="empty-state week-empty">
          <FormingRing dots={120} size={120} sukun={false} />
          <p className="page-sub">{t('week_empty')}</p>
        </section>
      ) : (
        <>
          <Card className="week-wheel-card">
            <MiniWheel values={view.averages} dots={400} size={224} labels={labels} details={details} className="week-wheel" />
          </Card>

          <Card className="week-score-card">
            <div className="week-score">
              {view.newBest ? <BestRipple key={view.weekId} weekId={view.weekId} demo={demo} /> : null}
              <bdi className="week-score-value">{view.score}/28</bdi>
            </div>
            <p className="week-best">
              {view.best === null ? t('best_none') : <>{t('best')} <bdi>{view.best}/28</bdi></>}
            </p>
            {view.newBest ? <Chip tone="primary">{t('new_best')}</Chip> : null}
          </Card>

          <Card className="week-streak-card">
            <h2 className="card-title">{t('streak', { n: view.streak })}</h2>
            <StreakDots days={view.dayScores} labels={days} label={t('streak', { n: view.streak })} />
          </Card>
        </>
      )}

      {challenges.length ? (
        <section className="week-section" aria-labelledby="challenges">
          <h2 id="challenges" className="section-title">{t('challenges')}</h2>
          <ul className="card-list">
            {challenges.map((row) => <li key={row.key}>{row.node}</li>)}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function WeekDemo() {
  const now = useNow(60000);
  const today = dayKey(now);
  const demo = useMemo(() => demoWeek(today), [today]);
  const view = weekView(demo);
  const challenges = demo.circles.map((c) => ({
    key: c.id, node: <ChallengeRow name={c.name} done={c.sessionsDone} goal={c.weeklyGoal} />,
  }));
  return <WeekBody view={view} demo challenges={challenges} />;
}

function WeekLive({ uid }) {
  const t = useT();
  const { lang } = useLang();
  const now = useNow(60000);
  const today = dayKey(now);
  const monday = weekKeys(today)[0];
  const profile = useDocData(['users', uid]);
  const records = useDocData(['users', uid, 'records', 'main']);
  const days = useCollection(['users', uid, 'days'], ['__name__', '>=', monday]);
  const circles = useCollection(['circles'], ['members', 'array-contains', uid]);

  if (!profile.ready || !records.ready || !days.ready) {
    return <div className="center-block"><Loader label={t('loading')} /></div>;
  }
  const view = weekView({
    today,
    days: Object.fromEntries(days.docs.map((d) => [d.id, d])),
    goals: cleanGoals(profile.data && profile.data.goals),
    records: records.data || {},
  });
  const challenges = circles.docs
    .slice()
    .sort((a, b) => String(a.name).localeCompare(String(b.name), lang))
    .map((c) => ({ key: c.id, node: <LiveChallenge circle={c} weekId={view.weekId} /> }));
  return <WeekBody view={view} challenges={challenges} />;
}

export default function Week({ query }) {
  const user = getUser();
  if (query.get('demo') === '1' || !user) return <WeekDemo />; // without an account only the demo gets here
  return <WeekLive uid={user.uid} />;
}
