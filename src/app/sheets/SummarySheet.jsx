/* Session summary (brief §20): focus minutes, times you left, the circle's progress, and today's wheel
   with the new minutes in it. Coming back is said kindly, never as a reproach. */
import { BottomSheet, Button, MiniWheel } from '../../ui/index.js';
import { useT } from '../../i18n/app.js';
import { dayFractions, dayPoints } from '../../lib/score.js';
import { DEFAULT_WEEKLY_GOAL, cleanGoals } from '../goals.js';
import { useDay, useProfile } from '../data.js';

/* summary = { natural, sessionId, focusMin, leaves, day (YYYY-MM-DD) }; week = the circle's week doc
   ({} when it does not exist yet), or null while it is still loading. */
export default function SummarySheet({ uid, summary, weeklyGoal, week, onAnother, onFinish }) {
  const t = useT();
  const profile = useProfile(uid);
  const day = useDay(uid, summary.day);
  const goals = cleanGoals(profile.data && profile.data.goals);
  const d = day.data || {};
  const { score } = dayPoints(d, goals);

  const done = (week && week.sessionsDone) || 0;
  const counted = !!(week && Array.isArray(week.countedSessions) && week.countedSessions.includes(summary.sessionId));
  const goal = weeklyGoal || DEFAULT_WEEKLY_GOAL;
  // Ending early does not count for the circle. A completed session shows its +1 even before it is saved.
  const after = summary.natural && !counted ? done + 1 : done;

  return (
    <BottomSheet title={t(summary.natural ? 'done_title' : 'session_ended')} onClose={onAnother} className="summary-sheet">
      {summary.natural ? <p className="page-sub summary-intro">{t('living_done')}</p> : null}
      <div className="summary-wheel">
        <MiniWheel values={dayFractions(d, goals)} dots={150} size={112} label={t('day_score', { n: score })}>
          <bdi className="summary-score" aria-hidden="true">{score}/4</bdi>
        </MiniWheel>
      </div>

      <dl className="summary-stats">
        <div className="summary-stat">
          <dt>{t('stat_focus')}</dt>
          <dd><bdi dir="ltr">{summary.focusMin}</bdi></dd>
        </div>
        <div className="summary-stat">
          <dt>{t('stat_left')}</dt>
          <dd><bdi dir="ltr">{summary.leaves}</bdi></dd>
        </div>
        <div className="summary-stat is-circle">
          <dt>{t('stat_circle')}</dt>
          <dd>
            <bdi dir="ltr">
              {summary.natural ? <><span className="summary-plus">+1</span><span className="summary-arrow"> → </span></> : null}
              {week ? `${after}/${goal}` : '–'}
            </bdi>
          </dd>
        </div>
      </dl>

      {summary.leaves >= 1 ? <p className="summary-note">{t('came_back')}</p> : null}

      <div className="dr-sheet-actions">
        <Button block onClick={onAnother}>{t('another')}</Button>
        <Button block variant="secondary" onClick={onFinish}>{t('finish')}</Button>
      </div>
    </BottomSheet>
  );
}
