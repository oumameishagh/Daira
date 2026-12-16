# ADR-006: Module boundaries

## Status
Accepted

## Date
2026-12-16

## Context
Daira's source is split into folders by role, but no rule said which folder may import which. Over time:
- `app/hooks.js` imported `firebase/firestore` directly to open listeners;
- pages built Firestore paths by hand (`['circles', code, 'weeks', weekId]`) in eight places;
- logic shared by pages, such as goals, names and member lists, was copied between pages instead of
  living in `lib/` (fixed in #29–#31).

Two constraints make the boundaries matter more than in most small apps:
- The landing must stay under 35 KB gzipped and must not download Firebase. Only `app/load.js` may reach
  the app chunk, through a dynamic `import()`.
- Pure logic in `lib/` is unit tested in Node, so it cannot depend on React or Firebase.

## Decision
Five layers, and what each may import:

| Layer | Holds | May import |
|---|---|---|
| `lib/` | Pure logic: scores, sessions, turns, goals, names, time, codes, prefs | `lib/` only |
| `ui/` | The design system: components and their helpers | `react`, `ui/` |
| `firebase/` | The only code that imports `firebase/*`: `init`, `clock`, `paths` (the schema), `api` (commands), `live` (listeners, #44) | `firebase/*`, `react` (for `live.js`), `lib/`, `firebase/` |
| `app/` | The app chunk: pages, sheets, query hooks (`data.js`, #45), the session protocol | `lib/`, `ui/`, `firebase/`, `i18n/`, `router` |
| entry | `main.jsx`, `App.jsx`, `router`, `routes`, `i18n/`, `landing/`, `pwa` | `lib/`, `ui/`, `i18n/`; `app/` only through `app/load.js`'s dynamic import |

Further rules:
- Pages and sheets do not build Firestore paths. They read through the query hooks in `app/data.js` and
  write through the commands in `firebase/api.js`. Both build their paths from `firebase/paths.js`.
- Firestore paths are spelled once, in `firebase/paths.js`. The security rules match the same paths.
- Pages may import the sign-in and device helpers of `firebase/init.js` (`ensureSignedIn`, `authReady`,
  `forgetDevice`, `USE_EMULATOR`). Its `fb()` is no use to a page, which cannot import the SDK.
- **Enforcement (#48):**
  - ESLint `no-restricted-imports` per folder, so a wrong import fails `npm run lint`;
  - `tests/unit/boundaries.test.js` follows the static imports from `src/main.jsx` and fails if the
    entry chunk reaches `firebase/` or `app/`. It complements `npm run budget`, which checks the size.

## Alternatives Considered

### Feature folders (`circle/`, `session/`, `week/`, each with its own pages, hooks and data)
- Pros: everything about one feature is in one place.
- Cons: the features share almost all their data (circles, members, weeks, days), and the landing must
  stay Firebase-free, which is a rule about layers, not features. Feature folders would still need
  layer rules inside each folder.
- Rejected. `app/session/` is the one feature-shaped folder, because the session protocol is a unit.

### dependency-cruiser or a monorepo with packages
- Pros: richer import rules, or boundaries enforced by package manifests.
- Cons: a new tool or a workspace setup for five folders. ESLint is already there (ADR-003), and one test
  covers the entry chunk.
- Rejected.

### No written rule, only review
- Pros: nothing to maintain.
- Cons: the leaks above happened under review.
- Rejected.

## Consequences
- A wrong import fails lint, and an entry-chunk leak fails a unit test, before the budget check notices it.
- Moving the listeners out of `app/hooks.js` into `firebase/live.js` (#44) and the paths out of the pages
  (#45, #46) is needed before the ESLint rule can be turned on (#48).
- The landing's budget and its Firebase-free property are now separate checks: size, and imports.
