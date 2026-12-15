/* /week?demo=1: a sample week for a first look without an account (brief §21). Built on the device only:
   it never reads or writes Firebase, and nothing of it is ever stored or mixed with real data.
   The week is a full one, Monday to Sunday, so that 22/28 is reachable: [2, 3, 3, 2, 4, 4, 4], a new best
   over 19, three balanced days in a row (Friday to Sunday), and "L3 Réseaux" at 8/10. */
import { DEFAULT_GOALS } from '../lib/score.js';
import { addDays, isoWeekId, weekKeys } from '../lib/time.js';

// studyMin, breakMin, sleepH, phoneFreeH against the default goals (study 3 h, sleep 7 h, phone-free 1 h).
const SAMPLE_DAYS = [
  [150, 25, 7.5, 0.5], // 2: breaks, sleep
  [190, 30, 6.5, 1], //   3: study, breaks, phone-free
  [200, 20, 7, 1.5], //   3: study, sleep, phone-free
  [120, 20, 6, 1], //     2: breaks, phone-free
  [185, 30, 7.5, 1], //   4
  [200, 35, 8, 2], //     4
  [180, 30, 7, 1.5], //   4
];

export function demoWeek(now = new Date()) {
  const keys = weekKeys(now);
  const days = {};
  keys.forEach((k, i) => {
    const [studyMin, breakMin, sleepH, phoneFreeH] = SAMPLE_DAYS[i];
    days[k] = { studyMin, breakMin, sleepH, phoneFreeH };
  });
  const lastWeek = isoWeekId(addDays(keys[0], -7));
  const twoWeeksAgo = isoWeekId(addDays(keys[0], -14));
  return {
    today: keys[6], // the whole week is shown as lived
    goals: DEFAULT_GOALS,
    days,
    records: { weekScores: { [twoWeeksAgo]: 15, [lastWeek]: 19 }, currentStreak: 3, streakStart: keys[4] },
    circles: [{ id: 'K7M2', name: 'L3 Réseaux', weeklyGoal: 10, sessionsDone: 8 }],
  };
}
