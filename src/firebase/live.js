/* Live Firestore reads (ADR-007): one document or one collection, kept up to date by a snapshot
   listener. The app's query hooks (app/data.js) are built on these; pages do not call them directly. */
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { fb } from './init.js';

/* What a live read returns, from the last snapshot (stored with the key it was read for): ready once a
   snapshot for the current key has arrived; paused (no key), the last data stays and counts as ready.
   A new key keeps showing the last data, not ready, until its own first snapshot. */
function liveState(key, last) {
  const current = last.key === key;
  return { value: last.value, ready: !key || current, error: !key || current ? last.error : null };
}

/* Live data of one document: { data, ready, error }. `path` is an array like ['users', uid], or null to
   pause listening (the last data stays). */
export function useDocData(path) {
  const key = path ? path.join('/') : null;
  const [last, setLast] = useState({ key: null, value: null, error: null });
  useEffect(() => {
    if (!key) return undefined;
    return onSnapshot(
      doc(fb().db, key),
      // 'estimate': a serverTimestamp() just written reads as the local time until the server's arrives
      (snap) => setLast({ key, value: snap.exists() ? snap.data({ serverTimestamps: 'estimate' }) : null, error: null }),
      (error) => setLast({ key, value: null, error }),
    );
  }, [key]);
  const { value, ready, error } = liveState(key, last);
  return { data: value, ready, error };
}

/* Live documents of a collection, optionally filtered by one where() clause:
   useCollection(['circles'], ['members', 'array-contains', uid]) → { docs: [{ id, ...data }], ready, error }. */
export function useCollection(path, filter) {
  const col = path ? path.join('/') : null;
  const [field, op, value] = filter || [];
  const key = col && col + (filter ? '?' + filter.join(' ') : '');
  const [last, setLast] = useState({ key: null, value: [], error: null });
  useEffect(() => {
    if (!key) return undefined;
    const ref = collection(fb().db, col);
    return onSnapshot(
      field ? query(ref, where(field, op, value)) : ref,
      (snap) => setLast({ key, value: snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })), error: null }),
      (error) => setLast({ key, value: [], error }),
    );
  }, [key, col, field, op, value]);
  const { value: docs, ready, error } = liveState(key, last);
  return { docs, ready, error };
}
