# ADR-007: The data access contract

## Status
Accepted

## Date
2026-12-16

## Context
Reads and writes had no common contract.

**Reads.** Pages opened listeners by raw path and read raw snapshots. Each page guarded the fields in its
own way: `(c.members || [])`, `Array.isArray(week.data.countedSessions)`, `Number(week.data.sessionsDone)
|| 0`. Times arrived as SDK `Timestamp`s, or as local estimates just after a `serverTimestamp()` write. A
document written by an older app version, or edited by hand, reached the page as it was.

**Writes.** `api.js` had three behaviours without saying so:
- a `CircleError` with a key for circle transactions;
- a raw `FirebaseError`, or nothing, for writes to the user's own documents;
- silence for background writes, and not always (a background recompute could reject unhandled).

One visible bug came out of this: an offline check-in is saved on the device, but its follow-up recompute
needs the server. The recompute's failure reached the sheet, which then said the day was not saved.

## Decision

### Queries: `app/data.js`
- One hook per thing a page reads: `useProfile(uid)`, `useDay(uid, key)`, `useDays(uid, from)`,
  `useRecords(uid)`, `useMyCircles(uid)`, `useCircle(code)`, `useMembers(code)`, `useCircleWeek(code,
  weekId)`.
- Each returns **`{ ready, error, data }`**. `data` is `null` for a document that does not exist, and an
  array for a list. A `null` argument pauses the hook, and the last data stays.
- `data` is normalised by `lib/model.js`:
  - one shape per document;
  - a missing or malformed field reads as `null` (an empty list or map for lists and maps);
  - times read as server milliseconds;
  - **a normaliser never fills in a default.** A weekly goal of 10, or the default goals, are each
    page's choice, so a page can still tell "not set" from "set to the default".
- `data` keeps the same object until the snapshot changes, so effects and identity comparisons (the
  session's circle, ADR-004) behave as with raw snapshots.
- The hooks are built on `firebase/live.js` (`useDocData`, `useCollection`) and `firebase/paths.js`.
  Pages do not import either.

### Commands: `firebase/api.js` (#47)
- A command throws only **`ApiError`**, with a key the UI translates: `no_circle`, `full`, `net_err`
  or `save_err`.
- Every command is one of three kinds, named in its comment:
  1. **Own-document writes** (profile, goals, name, check-in, session minutes). Saved on the device at
     once. The command resolves when the server confirms, or after 5 s (`settled`). Offline is not an
     error. It throws `save_err` only when the write itself is refused. A follow-up recompute is
     background work and never makes the write look failed.
  2. **Network transactions** (create, join, start, leave, delete my data). They need the server. The
     wait is bounded by `online()` (8 s), and they throw `no_circle`, `full` or `net_err`. Creating a
     circle is single-flight (ADR-005).
  3. **Background** (heartbeat, marking left or back, entering the session, phase changes, the weekly
     count, recomputes). They never throw. A failure is dropped, and the next call or another phone
     repairs it.
- `recomputeScores` reads the stored goals through `cleanGoals`, as the pages do.

## Alternatives Considered

### Firestore `withConverter`
- Pros: the SDK's own place for this.
- Cons: a converter also runs on writes, and almost every write here is a partial merge or carries
  `serverTimestamp()` or `increment()`, which a converter must pass through untouched. Reads still need
  `ready` and `error` around the data, and the normalisers would be harder to test without the SDK.
- Rejected.

### TanStack Query
- Pros: a well-known query layer with loading and error states.
- Cons: a second cache over Firestore's own device cache and listeners, and a dependency in the app
  chunk, for eight listeners.
- Rejected.

### Schema libraries (zod, valibot)
- Pros: declarative shapes.
- Cons: a dependency for six small functions, and their default-filling features are the opposite of
  "never fill in a default".
- Rejected.

### Keep normalising in each page
- Cons: the copies drifted (the context above).
- Rejected.

## Consequences
- A page reads one shape per document. Malformed data shows as missing, not as a crash or a wrong number.
- The UI handles one error type with four keys. Background failures never reach the user.
- `lib/model.js` is unit tested, including that a normalised circle and member give the same session
  state and status as raw ones.
- Moving the pages (#45, #46) and the commands (#47) is behaviour-preserving work, checked by the
  end-to-end tests. The one intended change is the offline check-in.
