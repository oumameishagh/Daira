# Daira · دائرة

**Study with others. Compete only with yourself.**

Daira (دائرة, "circle") lets students study together in circles with their phones down. Friends join a circle with a four-character code and share one timer and one break. If someone leaves the app, the circle sees it (their dots turn grey, never red) and waits for them: no punishment. Daira rewards balance (study, breaks, sleep, phone-free time), not hours, and you only ever compete with your own best week.

It has two parts:

- **The landing page** (`/`): thousands of ink dots on warm paper that only come together when you stay still, then tell the product story as you scroll. Raw WebGL2, no images, no video, under 35 KB of JavaScript.
- **The app** (`/start` onwards): a mobile-first PWA with circles, live sessions, a balance wheel for each day, and a weekly score out of 28.

Arabic (right to left), French and English. Built for Ryze Hacks 2026.

**Live: [daira-ryze.web.app](https://daira-ryze.web.app)**

## Contents

- [Run it on your computer](#run-it-on-your-computer)
- [Try it with two phones on the same Wi-Fi](#try-it-with-two-phones-on-the-same-wi-fi)
- [Tests](#tests)
- [Acceptance checklist](#acceptance-checklist)
- [Deploy on the free Spark plan](#deploy-on-the-free-spark-plan)
- [How it is built](#how-it-is-built)

## Run it on your computer

You need **Node.js 20.19+ or 22.12+** and **Java 21+** (the Firestore emulator runs on Java). No Firebase account is needed: in development Daira talks only to the local Firebase emulators, under the made-up project `demo-daira`.

```bash
npm install
npm run emulators    # terminal 1: Auth and Firestore emulators
npm run dev          # terminal 2: the app on http://localhost:5173
```

Nothing leaves your machine, and the data is wiped when the emulators stop.

Useful addresses:

| Address | What it shows |
|---|---|
| `/` | The landing page. Keep the mouse still for a second. |
| `/start` | Sign-up: a name and a language. |
| `/week?demo=1` | A full sample week. Needs no account and makes no Firebase calls. |
| `/circle/CODE?quick=1` | A session started from here lasts 30 s of focus and 15 s of break, for trying the whole flow quickly. Works with the emulators only. |

Ports: 5173 (dev server), 4173 (`npm run preview`), 8080 (Firestore emulator), 9099 (Auth emulator).

Each browser is its own user. To be two people on one computer, use a second browser or a private window.

## Try it with two phones on the same Wi-Fi

This is the best way to feel the live circle: one phone switches to another app, and the other phone sees it within two seconds.

1. Start `npm run emulators` and `npm run dev` on your computer. Both listen on the local network.
2. Note the **Network** address that Vite prints, for example `http://192.168.1.20:5173`.
3. Open that address on both phones. The app finds the emulators on the same computer by itself.
4. If a phone cannot load the page, or loads it but cannot sign in, allow incoming connections on ports **5173, 8080 and 9099** in your computer's firewall. For example, on Ubuntu run `sudo ufw allow 5173,8080,9099/tcp`. On macOS and Windows, accept the prompts for Node and Java on private networks.
5. On phone A, sign up, create a circle and share the code. On phone B, sign up and join with the code.
6. On phone A, open the circle with `?quick=1` at the end of the address and start a session. Both phones move into it.
7. Switch apps on phone B: on phone A, B's dots turn grey and a toast says "… · out of the circle". Come back to restore them.

A plain `http://` address on the network is not a secure origin, so phone browsers turn off two features there:

- **Wake Lock**: the screen may dim during a session. Set a longer screen timeout on the phones.
- **Web Share**: the Share button copies the text instead.

Both work on the deployed `https://` site. On Android Chrome, you can also list the address under `chrome://flags/#unsafely-treat-insecure-origin-as-secure`.

## Tests

| Command | What it checks | Time |
|---|---|---|
| `npm test` | 172 unit tests: scoring rules, days and ISO weeks, routes and redirects, that the three language files have the same keys, the dot-field and scene geometry, session timing and turns, the document shapes, and that the landing's chunk never loads Firebase. | ~3 s |
| `npm run test:rules` | 72 Firestore security-rules tests. 27 of them replay every write the app makes, through the real `src/firebase/api.js`, so a rule change that would refuse the current app fails here. Starts its own Firestore emulator, so stop `npm run emulators` first. | ~20 s |
| `npm run test:e2e` | 20 browser tests of the acceptance checklist, against a production build and the emulators. | 2–3 min |
| `npm run lint` | ESLint: the recommended rules, React's hooks rules, and which folder may import which. | ~10 s |
| `npm run build && npm run budget` | The landing's JavaScript must stay at or under 35 KB gzipped (React excluded). | a few seconds |

About `npm run test:e2e`:

- It starts the emulators unless they are already running.
- It builds an emulator-only copy of the app into `tests/e2e/.artifacts/dist` and serves it on port 4300. It never touches `dist/`, so a test run can never produce a build that gets deployed by mistake.
- It needs Chromium. Run `npx playwright install chromium` once, or point `CHROME_PATH` at a Chromium or Chrome you already have.
- Headless browsers keep every page visible, so "switching apps" is simulated the way the page sees it (`visibilitychange`).
- The evening check-in, shown after 19:00, is tested in a time zone where it is evening at that moment.

## Acceptance checklist

The checklist from the brief, and how each item is checked.

| Item | Checked by |
|---|---|
| At load the dots are scattered and restless; moving the cursor scatters them further. | By eye on `/`. |
| Stopping for about 1 s gathers them into one ring with a small ring at the centre; the counter counts the seconds of stillness. | By eye. The stillness rules are in `tests/unit/hero.test.js`. |
| Staying still fills the ring with teal over 6 s, then one ripple and the "complete" line appear, once. | By eye. The fill and completion are in `tests/unit/hero.test.js`. |
| Scrolling morphs the same dots: four rings (one goes grey and comes back), the four-colour wheel, two rings counting 19 → 22, the word «دائرة», then the sukūn beside the button. | By eye. The geometry is in `tests/unit/story.test.js`. |
| No red anywhere; the "left" state is grey with a text label. | `tests/e2e/landing.spec.js` and `tests/e2e/circle.spec.js` count red pixels on screenshots. |
| Arabic mirrors the whole layout; numbers stay left to right. | `tests/e2e/landing.spec.js`; language-file parity in `tests/unit/i18n.test.js`. |
| Reduced motion or Save-Data shows static SVG shapes and no canvas. | `tests/e2e/landing.spec.js` |
| No three.js, images or video; landing JS ≤ 35 KB gzipped; 60 fps on desktop. | `npm run budget`. For the frame rate, use Chrome DevTools → Rendering → Frame Rendering Stats. |
| At 375 px nothing overflows sideways, and the text sits under the shape. | `tests/e2e/landing.spec.js`, in all three languages. |
| A new visitor goes landing → `/start` → `/goals` → `/home`; a returning visitor lands on `/home`. | `tests/e2e/app.spec.js` |
| Create a circle, share the code, join from a second phone; both see each other live. | `tests/e2e/circle.spec.js` |
| Starting a session moves every member into it; both timers show the same time. | `tests/e2e/circle.spec.js` (within 1 s) |
| Switching apps on one phone turns that member grey on the other within 2 s, with a toast; coming back restores it. | `tests/e2e/circle.spec.js`, then two real phones (see above). |
| The break starts on all phones together; the summary shows focus minutes, leaves and the circle's +1 exactly once. | `tests/e2e/circle.spec.js`; the database is checked for exactly one count. |
| The evening check-in completes the day's wheel; «My week» shows the score out of 28, the best week, the streak and the challenges. | `tests/e2e/circle.spec.js` |
| `/week?demo=1` shows a "Sample data" badge. | `tests/e2e/app.spec.js` |
| Firestore rules block reading another user's data. | `npm run test:rules` |
| No console errors. | Every end-to-end test fails on any console error. |

The end-to-end tests also check that the app installs as a PWA, works offline, and paints the landing's text within 2.5 s on a throttled "Fast 3G" phone: `tests/e2e/pwa.spec.js` and `tests/e2e/performance.spec.js`.

## Deploy on the free Spark plan

Daira needs only Firebase Hosting, Anonymous sign-in and one Cloud Firestore database. All three are part of the free **Spark** plan.

> **Never enable billing.** A Spark project has no billing account. If the console offers to upgrade to Blaze, decline: nothing in Daira needs it. Firestore's free quota is 50,000 reads, 20,000 writes and 20,000 deletes a day, and 1 GiB of data, far more than a demo uses.

Everything below runs from the terminal with the Firebase CLI that comes with the project (`npx firebase`). The console steps are only a fallback.

### 1. Sign in and create the project

```bash
npx firebase login                     # or login:add for a second Google account
npx firebase projects:create your-project --display-name Daira
```

- **The project ID must be unique** across all of Firebase. If yours is taken, try another.
- **If the command is refused** because the account has never used Firebase, open [console.firebase.google.com](https://console.firebase.google.com/) once with that account, accept the terms, and run it again.
- **School and work accounts** may not be allowed to create projects. Then create the project in the console, or use a personal account.

### 2. Web app, database and sign-in

```bash
npx firebase apps:create web Daira --project your-project
npx firebase apps:sdkconfig web --project your-project     # prints the config for step 3
npx firebase firestore:databases:create "(default)" --location eur3 --edition standard --project your-project
npx firebase deploy --only auth --project your-project      # turns on Anonymous sign-in
```

- **Database location:** pick one near your users; it cannot be changed later. If `databases:create` says the Cloud Firestore API is not enabled, open the link it prints, enable the API, and run it again.
- **Anonymous sign-in** comes from the `auth` block in `firebase.json`.

**Console fallback** ([console.firebase.google.com](https://console.firebase.google.com/)):
- **Security → Authentication → Sign-in method:** enable **Anonymous**.
- **Databases & Storage → Firestore → Create database:** choose **Standard edition** and **Production mode**.
- **Project settings → Your apps:** add a **Web** app.

### 3. Point the build at your project

Copy `.env.example` to `.env.local` and fill it in from the web app's config:

```bash
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_APP_ID=1:...:web:...
VITE_USE_EMULATOR=false
```

`.env.local` is not committed. `npm run dev` keeps using the emulators even with this file present; only builds use it.

### 4. Choose the address

`firebase.json` deploys to the Hosting site `daira-ryze` (`"site": "daira-ryze"`), which is the live Daira at [daira-ryze.web.app](https://daira-ryze.web.app). For your own project, either:
- create your own site, and put its name in `"site"`:

  ```bash
  npx firebase hosting:sites:create your-site --project your-project
  ```

- or remove the `"site"` line to deploy to the project's default site, `https://your-project.web.app`.

### 5. Build, check and deploy

```bash
npm run build
grep -l "your-project" dist/assets/*.js    # prints a file: the build talks to your project
npx firebase deploy --only hosting,firestore --project your-project
```

- **Build after `.env.local` exists.** A build made without it talks to the local emulators and will not work once deployed. The `grep` line above catches that.
- **The deploy publishes** the site, the Firestore rules and the indexes, and prints the site's address.

After a later change, run `npm run build` and the deploy command again. Pages always fetch the newest version first, so the update shows on the next load.

## How it is built

- **Vite + React 19**, with a small custom router.
- **The landing:** `/` loads only the landing (about 24 KB of JavaScript, gzipped). The app and Firebase are a separate chunk, downloaded when you open the app.
- **The dots:** a framework-free WebGL2 module (`src/landing/dots.js`, about 8 KB gzipped) that draws thousands of points. Their physics runs on the CPU.
- **Static mode:** with reduced motion, Save-Data, a 2G connection or no WebGL2, the dots are replaced by static SVG shapes, and the engine is never downloaded. Visitors can also choose it with "Pause motion" in the footer.
- **Firebase:** Anonymous Auth and Cloud Firestore with live listeners.
  - Each phone works out the session timer from the server's start time, so all phones agree.
  - Whoever notices a phase change first writes it, in a transaction.
  - Firestore keeps a copy on the device, so pages open from cache on slow networks.
- **The PWA:** a hand-written service worker (`src/sw.js`).
  - Pages: network first, falling back to the saved page when offline or after 3 s.
  - Hashed files: from the cache first.
  - Google Fonts: from the cache, refreshed in the background.
- **Design system:** `Daira-Design-System/` is the source of truth (tokens, copy, components). Its components are ported to `src/ui/`.
- **Languages:** `src/i18n/{ar,fr,en}.json`. Gender-neutral Arabic, Western digits everywhere. Layouts use logical CSS properties, so they mirror.

```
src/
  main.jsx, App.jsx, router.jsx   the entry chunk, with the landing
  landing/      the landing: dots engine, scenes, static shapes
  app/          the app's lazy chunk (app/load.js is its only door)
    pages/, sheets/   what you see; they read through data.js and write through firebase/api.js
    data.js           one read hook per thing a page shows: { ready, error, data }
    session/          the multi-phone session protocol: the tally, the phase writer, the weekly count
  firebase/     the only code that imports the Firebase SDK
    paths.js          every Firestore path, in one place
    live.js           live listeners (used by app/data.js)
    api.js            every write: own documents, transactions, background
    clock.js          the server clock offset
  lib/          pure logic: scoring, sessions and turns, document shapes, goals, names, dates, codes
  ui/           design-system components (React only)
  i18n/         strings in ar, fr and en
  sw.js         the service worker (built into dist/sw.js)
tests/
  unit/         vitest
  rules/        Firestore rules (emulator), including a replay of every write the app makes
  e2e/          Playwright
docs/decisions/       why it is built this way (ADR-001 to ADR-007)
firestore.rules       security rules
firebase.json         hosting headers, rewrites, emulator ports
```

**The layers** (ADR-006, checked by `npm run lint` and a unit test):

- `lib/` imports nothing outside `lib/`. `ui/` imports only React.
- Only `firebase/` imports the Firebase SDK. Pages never build a Firestore path.
- The entry chunk never loads Firebase or the app, except through `app/load.js`'s dynamic import.

**Reads and writes** (ADR-007):

- A read hook returns `{ ready, error, data }`. `data` has one shape per document (`lib/model.js`): a missing or malformed field reads as `null`, and no default is filled in.
- A write throws only `ApiError`, whose key the page translates:
  - writes to your own documents are saved on the device at once, and offline is not an error;
  - transactions that need the server give up after 8 s;
  - background writes never throw.

**The data**, all in Firestore:

- `users/{uid}`: the user, with `days/{date}` and `records/main` under it.
- `circles/{code}`: the circle, with `members/{uid}` and `weeks/{weekId}` under it.

**Who can do what** (`firestore.rules`, ADR-001):

- You read and write only your own user data.
- Anyone signed in can read a circle (to join it by code), and add themselves while it has fewer than 8 members.
- A member changes a circle in three ways only:
  - leaving it;
  - starting a session with one of the three patterns, at the server's time, when no session is running;
  - moving its phase forward once the clock has reached it.

  Its name, goal and host never change.
- A member document is written only by its member, with known fields and values.
- A circle's weekly count only goes up, by one session at a time, and is never deleted.
