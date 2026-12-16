/* Daira's Firestore schema in one place: the path of every document and collection, as segments. The
   security rules (firestore.rules) match the same paths. Plain arrays, so the read hooks (app/data.js)
   and the writes (api.js) build their references from the same names. */
export const paths = {
  user: (uid) => ['users', uid], //                      { name, lang, goals, createdAt }
  days: (uid) => ['users', uid, 'days'],
  day: (uid, key) => ['users', uid, 'days', key], //    YYYY-MM-DD: { studyMin, breakMin, sleepH, phoneFreeH, score }
  records: (uid) => ['users', uid, 'records', 'main'], // { weekScores, bestWeek, bestWeekId, bestStreak, ... }
  circles: () => ['circles'],
  circle: (code) => ['circles', code], //               { name, weeklyGoal, members, hostId, phase, sessionId, ... }
  members: (code) => ['circles', code, 'members'],
  member: (code, uid) => ['circles', code, 'members', uid], // { name, status, leaves, lastSeen, sessionId }
  weeks: (code) => ['circles', code, 'weeks'],
  week: (code, weekId) => ['circles', code, 'weeks', weekId], // YYYY-Www: { sessionsDone, countedSessions }
};
