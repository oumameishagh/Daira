# ADR-005: Single-flight circle creation

## Status
Accepted

## Date
2026-12-16

## Context
`createCircle` draws a random code and writes the circle and the host's member document in one
transaction. It tries up to six codes. The page used to wait on it through `online()`, which gives up
after 8 s and shows "net_err", but the transaction loop goes on. On a slow connection the first circle
could still be written after the page had given up. The user, told it failed, tapped "Create" again and
started a second loop, which made a second circle with another code. Both circles then showed on Home,
and the Created screen showed only the second code.

Joining, starting, leaving and deleting do not have this problem. Each is idempotent: a second join or
leave finds the work already done, and a second start finds the session already running.

## Decision
- `createCircle` is **not bounded in time**. It resolves with the code, or rejects with a `CircleError`.
  `online(work)` is exported, so the page can bound its own wait.
- The create form keeps the creation in progress, `{ name, work }`, in its state until it ends:
  - while it runs, the name field and the weekly goal are disabled, so what was sent is what is shown;
  - a tap after a timeout waits on the same `work` again instead of starting another loop;
  - if `work` fails, it is forgotten and the next tap starts a new creation;
  - on success, the Created screen shows the `{ code, name }` that was actually written.
- The job lives in the form, not in a module: closing the sheet forgets it. A creation still running in the
  background then appears on Home like any other circle. It is never handed to a later, unrelated creation.

## Alternatives Considered

### Reuse the code: retry with the same code and accept it if `hostId == me`
- Pros: no state kept on the page.
- Cons: two deliberate creations by the same user cannot be told apart from one creation retried. Drawing
  the same code again also means the first attempt's transaction and the retry race on the same document.
- Rejected.

### A nonce field written with the circle
- Pros: an attempt can be recognised on the server.
- Cons: one more field for the security rules (ADR-001) to allow and check, and for every reader to
  ignore, only to fix something the page can fix itself.
- Rejected.

### Keep the pending creation in a module-level variable in `api.js`
- Pros: survives the sheet being closed and opened again.
- Cons: a creation the page never saw would be returned to a later creation with another name.
- Rejected.

## Consequences
- One tap path makes at most one circle per creation, however slow the connection.
- After a timeout the error stays visible with the fields locked. "Create" means "wait for it again" until
  the creation succeeds or fails.
- The other circle writes keep their bounded wait inside `api.js` (`online()` there), since repeating them
  is harmless.
