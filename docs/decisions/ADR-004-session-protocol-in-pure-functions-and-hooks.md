# ADR-004: The session protocol in pure functions and three hooks

## Status
Accepted

## Date
2026-12-16

## Context
`src/app/pages/Session.jsx` held the whole multi-phone protocol in about 330 lines, with 12 effects and
7 `eslint-disable` comments. The protocol covers:
- adopting the session;
- counting this phone's visible minutes;
- marking the member left or back;
- writing phase changes in turns;
- counting the session once for the circle's week;
- settling the minutes when the session ends, when the user ends it, or when the page is left.

Several of those steps read values the component wrote into refs while rendering, such as the turn order,
the current phase and the session's circle. The turn order was worked out in two places. None of this
could be tested without a browser and two phones.

## Decision
- **Pure functions in `lib/`**, unit tested:
  - `turns.js`: `turnOrder(people)`, the uids studying in sorted order, and `turnDelay(order, uid)`, 1.5 s
    per place, with a phone outside the order going last.
  - `session.js` (already there): `sessionState`, `sessionEnd`, `splitSpan`.
- **Three hooks in `src/app/session/`:**
  - `useSessionTally`: the tally's lifecycle. It enters the session, counts visible time, marks left and
    back, beats, and saves to `sessionStorage`. It exposes `settle()` (for "End session"), settles when
    the session is over and tells the page through `onOver` (an effect event), and settles on unmount. It
    owns the one shared `done` ref.
  - `useTurnOrder`: the turn order (below), shared by the two writers.
  - `usePhaseWriter`: writes the phase the clock says has come, when it is this phone's turn.
  - `useCountOnce`: the weekly +1 for a completed session, in the same turns.
- **Session.jsx only composes** these hooks and renders. `useWakeLock` and `useClockSettled` move to
  `app/hooks.js`.
- **Invariants the hooks keep:**
  - The turn order comes from the last render in which the session was live. At the end, everyone reads
    idle, so a later order would be empty. It is held in a ref written by `useLayoutEffect`, never during
    render, and is never an effect dependency: a change of order must not re-run or delay a write.
  - `done` is one ref, shared by the tally, the summary and the toasts. After the settle, nothing marks the
    member or adds minutes again.
  - The phase writer waits for `clockMeasured()`. A phone with a wrong clock never ends a phase for
    everyone, and the rules (ADR-001) refuse an early phase anyway.
  - `weekId` comes from the session's own circle snapshot, the week of the session's end, so every phone
    counts the same week even if another session has started since.
  - Effect dependencies are primitives (ids, phase names, booleans), so a new circle snapshot with the
    same values does not re-run an effect.
  - Latest values reach long-lived callbacks (visibility, intervals, unmount) through refs set in layout
    effects, or through `useEffectEvent` where an effect only needs the latest values.

## Alternatives Considered

### One reducer or state machine for the whole session
- Pros: every transition in one place.
- Cons: the same effects are still needed for timers, visibility, Firestore writes and the clock. A
  reducer moves the state but not the work.
- Rejected.

### XState
- Pros: explicit states and visualisation.
- Cons: a dependency, and a second way of writing state, for a protocol of about five states.
- Rejected.

### Keep Session.jsx whole and only add tests
- Pros: no move.
- Cons: the protocol can only be tested through the page, and the render-time ref writes stay.
- Rejected.

## Consequences
- The turn logic, the tally and the protocol rules can be read and tested without the page.
- Session.jsx loses its `eslint-disable` comments, and the lint exception for it is removed (#39).
- The behaviour is unchanged. The two-phone end-to-end test checks the timers, left and back, the break,
  the stored phase, the summaries and the weekly +1.
