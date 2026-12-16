# ADR-001: The security rules are the server-side contract

## Status
Accepted

## Date
2026-12-16

## Context
Daira has no server code. It runs on the Firebase Spark plan, with billing off, so there are no Cloud
Functions. Every write comes from a phone. This includes the shared state of a live session: the phase,
the start time, the pattern and the circle's weekly count.

The phones keep that state consistent with client transactions:
- `startSession` writes only when no session is running;
- `advancePhase` only moves the phase forward;
- `countSession` adds a session to the week only once.

`firestore.rules` checked only membership. Any member could write any field of `circles/{code}`, of their
member document, and of `weeks/{weekId}`. Doing so from devtools could, for example:
- rename someone else's circle;
- move a session backwards, or end it early for everyone;
- set the weekly count to any number.

Older clients make the same writes from their cache. The PWA keeps a version until the visitor reloads.
Rules that refuse one of today's writes would break those phones.

## Decision
The rules state what each write may change, field by field. They are the contract. The client
transactions stay as the cooperative path.

1. **First, a replay suite.** `tests/rules/client-writes.test.js` runs the real functions of
   `src/firebase/api.js` and `src/firebase/clock.js` against the emulator, with `fb()` swapped for a test
   database. Every write they start must be accepted, including fire-and-forget writes and background
   writes. Every rule change keeps this suite green.
2. **`circles/{code}`, create:** the existing checks. In addition, the keys are exactly `name`,
   `weeklyGoal`, `members`, `hostId`, `phase` and `createdAt`, and `createdAt == request.time`.
3. **`circles/{code}`, update by a member:** exactly one of three moves. `name`, `weeklyGoal`, `hostId`
   and `createdAt` never change. Joining by a non-member is unchanged.
   - *leave*: only `members` changes, and only the caller is removed.
   - *start*: only `phase`, `sessionId`, `startedAt`, `focusMin` and `breakMin` change. The `sessionId`
     is new and 16 hex characters, `phase == 'focus'` and `startedAt == request.time`. The pattern is
     25/5, 50/10 or 0.5/0.25 (the quick pattern used in development and end-to-end tests).
   - *advance*: only `phase` changes, and strictly forward in the order focus < break < idle, so
     focus → idle is allowed for a phone that missed the break. Timing is checked in whole milliseconds
     against `request.time`: break no earlier than start + focus − 5 s, idle no earlier than the end − 5 s.
     The stored pattern and `startedAt` must be valid.
4. **`members/{uid}`:**
   - On create, `keys()` must be a subset of `name`, `status`, `leaves`, `lastSeen` and `sessionId`. On
     update, `diff().affectedKeys()` must be a subset of the same fields.
   - Each field is checked when present or changed: `name` is 1–20 characters, `status` is one of
     idle/focus/break/left, `leaves` is an integer ≥ 0, `lastSeen == request.time`, and `sessionId` is 16
     hex characters.
   - Who may write is unchanged: the member's own uid, who is a member once the write is done.
5. **`weeks/{weekId}`:**
   - The id matches `YYYY-Www`, and the keys are `sessionsDone` and `countedSessions`.
   - Each write adds exactly one new 16-hex id and raises `sessionsDone` by exactly 1. An older document
     without the list counts as an empty list.
   - The list holds at most 500 ids, and the document is never deleted.
6. **Older documents:** fields read from an existing document use `resource.data.get(key, default)`,
   because a missing key is an error in rules. A circle left in a broken state can always be replaced by
   a new *start*.
7. **`users/{uid}/**` is unchanged:** owner only, any shape. Scores are computed on the phone because
   they are personal and never compared.
8. **Added in #41 (optional, deploy last):** a *start* may not replace a session still running by the
   server clock, except in its last five seconds, as for *idle*. A circle whose session cannot be timed
   (no `startedAt`, an unknown pattern) can still be started over.
   - Before #40 a phone could start before it had measured the server clock, and treated a refused start
     as `net_err`. Since #40 it waits up to 3 s for the clock and turns a refused start into joining the
     running session.
   - So these rules are deployed only once the #40 client has been live long enough that the owner accepts
     the rare case left: an older client, from its cache, with a clock several minutes ahead, sees
     `net_err` instead of joining.

The rules land in #26 (circles), #27 (member documents) and #28 (weeks). One commit each, and the replay
suite stays green after each.

## Alternatives Considered

### Cloud Functions as the referee
- Pros: the server writes phases and counts, and phones only ask.
- Cons: needs the Blaze plan, which means billing. It also adds a cold start to every phase change.
- Rejected: billing stays off.

### Keep membership-only rules
- Pros: nothing to change, and no risk of refusing a real write.
- Cons: any member can break a circle's session or its weekly count for everyone, from devtools.
- Rejected: the replay suite removes the risk that justified it.

### A copy of each client write in the tests, instead of running api.js
- Pros: no mocking.
- Cons: the copies drift from the code. A refused write then shows up only in production.
- Rejected: the replay runs the real functions, mocking only `fb()`. A spy on the Firestore write
  functions collects every write.

## Consequences
- A rule change that refuses a current client write fails `npm run test:rules` before it can be deployed.
  The suite was checked by refusing `status: 'left'`, a fire-and-forget write: it failed as it should.
- The two rules test files share one emulator and each clears it after every test, so `test:rules` runs
  them one after the other (`--no-file-parallelism`).
- Accepted limits:
  - A member can still add made-up session ids to the week, one per write, each raising the count by 1.
  - Sessions of 30 s focus and 15 s break are possible from devtools in production.
  - A phone whose clock moved after it was measured may have an early phase write refused. The client
    ignores the error, and another phone writes the phase.
- Deploying the new rules is a separate step and needs the owner's approval.
