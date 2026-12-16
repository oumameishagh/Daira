# ADR-003: ESLint with the React hooks rules, dev only

## Status
Accepted

## Date
2026-12-16

## Context
The repository had no linter. Session.jsx alone carried seven `eslint-disable` comments for a linter
that never ran.

Hooks mistakes cost the most in this app: a stale value in an effect, a ref read while rendering, an
effect that subscribes twice. Nothing checked for them. Neither did anything catch an identifier that
was used but no longer imported: during M7, `STATUS_WORD` was removed from Circle.jsx while one use
remained, and only the end-to-end tests found it.

## Decision
- ESLint 10, flat config (`eslint.config.js`), dev dependencies only: `eslint`, `@eslint/js`, `globals`
  and `eslint-plugin-react-hooks` 7.
- `js.configs.recommended` on every JavaScript file.
- `reactHooks.configs.flat.recommended` on `src/**`, as the plugin's README documents. That preset covers
  the rules of hooks, exhaustive dependencies, and the React Compiler's checks: refs during render,
  purity, and setState in effects.
- `npm run lint` runs `eslint . --max-warnings 0`, so a warning fails it like an error.
- Findings are fixed, not silenced. The patterns used:
  - *Latest value in a ref* (frame loops, observers): assign it in `useLayoutEffect`, which runs before any
    frame or observer callback reads it.
  - *State that follows a prop*: derive it during render, or keep "the value from the last render" in state
    (React's documented pattern). Never set it synchronously in an effect.
  - *Live reads* (`useDocData`, `useCollection`): store the last snapshot with the key it was read for,
    and derive `ready` from that key.
  - *Impure reads at mount* (`Date.now()`): a lazy `useState` initialiser.
- Two scoped exceptions, each written in the config with its reason:
  - `tests/e2e/**` allows the empty pattern `async ({}, use)`, which Playwright fixtures require.
  - Session.jsx turns off three compiler checks until its protocol moves into hooks (#36–#39). #39 removes
    this exception.

## Alternatives Considered

### Only `rules-of-hooks` and `exhaustive-deps`
- Pros: fewer findings to fix now.
- Cons: misses refs read during render and setState in effects, which are the bugs this app has had.
- Rejected.

### `recommended-latest`
- Pros: one more rule (`void-use-memo`).
- Cons: the README presents it as the bleeding-edge preset.
- Rejected for now. It can be revisited when it becomes the default.

### `eslint-disable` comments where a fix is not obvious
- Pros: quick.
- Cons: it brings back the situation this decision ends.
- Rejected. The only exceptions are the two scoped ones above, both in the config.

## Consequences
- `npm run lint` is part of every check from #35 on.
- The landing changed only in where three "latest value" refs are written, and in two stable callbacks.
  The landing, PWA and performance end-to-end tests pass, and the landing stays within its 35 KB budget.
- The React Compiler itself is not used in the build. The rules still apply, because they describe how
  React behaves either way.
