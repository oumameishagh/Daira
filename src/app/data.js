/* The app's reads (ADR-007): one hook per thing a page reads, each { ready, error, data }. `data` has the
   shapes of lib/model.js: null for a document that does not exist, an array for a list, and the same
   object until its snapshot changes. A null argument pauses the read (the last data stays). Paths come
   from firebase/paths.js; pages never build one. */
import { useMemo } from 'react';
import { useCollection, useDocData } from '../firebase/live.js';
import { paths } from '../firebase/paths.js';
import { circleOf, dayOf, memberOf, profileOf, recordsOf, weekOf } from '../lib/model.js';

function useDoc(path, id, of) {
  const live = useDocData(path);
  const data = useMemo(() => of(id, live.data), [of, id, live.data]);
  return { ready: live.ready, error: live.error, data };
}

function useList(path, filter, of) {
  const live = useCollection(path, filter);
  const data = useMemo(() => live.docs.map((d) => of(d.id, d)), [of, live.docs]);
  return { ready: live.ready, error: live.error, data };
}

/* users/{uid} */
export const useProfile = (uid) => useDoc(uid ? paths.user(uid) : null, uid, profileOf);

/* users/{uid}/days/{key} */
export const useDay = (uid, key) => useDoc(uid && key ? paths.day(uid, key) : null, key, dayOf);

/* users/{uid}/days from the day `from` (YYYY-MM-DD) on. */
export const useDays = (uid, from) => useList(uid ? paths.days(uid) : null, uid ? ['__name__', '>=', from] : null, dayOf);

/* users/{uid}/records/main */
export const useRecords = (uid) => useDoc(uid ? paths.records(uid) : null, 'main', recordsOf);

/* The circles the user is a member of. */
export const useMyCircles = (uid) => useList(uid ? paths.circles() : null, uid ? ['members', 'array-contains', uid] : null, circleOf);

/* circles/{code} */
export const useCircle = (code) => useDoc(code ? paths.circle(code) : null, code, circleOf);

/* circles/{code}/members */
export const useMembers = (code) => useList(code ? paths.members(code) : null, null, memberOf);

/* circles/{code}/weeks/{weekId}: the circle's weekly challenge. */
export const useCircleWeek = (code, weekId) => useDoc(code && weekId ? paths.week(code, weekId) : null, weekId, weekOf);
