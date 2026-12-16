# ADR-002: One owner for each piece of state

## Status
Accepted

## Date
2026-12-16

## Context
The user's name and language each lived in several places, and each page chose which one to trust:
- The name was in the Firestore profile (`users/{uid}.name`) and in the device user (`daira.user`).
  Home and Settings showed the profile's. The writes others see (presence, joining, creating a circle)
  used the device copy. After a rename on another phone, this phone kept telling the circle the old name.
- The language was in `daira.lang` (written by `src/i18n`), in the device user (`daira.user.lang`,
  written by Start and Settings and never read), and in the profile (`users/{uid}.lang`).
- `lib/prefs.js` declared its own `daira.lang` key, next to the one `src/i18n` owns.

## Decision
Each piece of state has one owner. Every other copy is a cache that follows the owner.

| State | Owner | Notes |
|---|---|---|
| Circles, members, weeks, profile, days, records | Firestore, with its device cache | Read live |
| Who this device is signed in as: `{ uid, name }` | `lib/prefs.js` (`daira.user`) | Read synchronously, so route guards don't wait for the network |
| Language on this device | `src/i18n` (`daira.lang`) | `profile.lang` is kept as a record only |
| Pause motion | `lib/prefs.js` (`daira.motion`) | |
| My name | The profile | The device keeps a copy for the moments before the profile loads and for offline writes |
| Minutes counted in a session | `app/tally.js` (`sessionStorage`) | |
| Server clock offset | `firebase/clock.js` | |

- `useMyName(uid, profile?)` returns the profile's name, or else the device copy. It is used both to
  show the name and in the presence, join and create writes. When the profile's name differs, it
  refreshes the device copy. Pages that already listen to the profile pass it in, so no second listener
  is opened.
- `setUser` stores `{ uid, name }` and nothing else. `getUser` ignores a `lang` saved by an older
  version. `lib/prefs.js` no longer names the `daira.lang` key. "Delete my data" still removes it, along
  with every other `daira.*` key.

## Alternatives Considered

### A reactive identity store (useSyncExternalStore over `daira.user`)
- Pros: every page re-renders when the device user changes, including from another tab.
- Cons: a delete in another tab would set the user to null in the middle of a session. Identity only
  changes across a navigation (Start, Delete my data), so a read during render is enough.
- Rejected.

### Zustand or Redux
- Pros: one familiar place for state.
- Cons: it adds a dependency to own what Firestore, `localStorage` and a context already own.
- Rejected.

### The device copy as the owner of the name
- Pros: it works offline from the first render.
- Cons: a rename on another phone would never reach this one.
- Rejected: the profile owns the name, and the copy follows it.

## Consequences
- After a rename on another phone, this phone shows the new name and sends it to its circles once the
  profile reaches it.
- The language is read and written in one module.
- `useMyName` writes `localStorage` from an effect. This is safe because the write only happens when the
  profile's name differs from the copy.
