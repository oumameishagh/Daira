# Daira redesign report

## Product experience

The landing puts the shared-study proposition and **Create your first circle** above the mobile fold. The existing WebGL particle story now opens inside a dedicated Living Circle panel, where pointer and touch movement disperse the dots and stillness lets them gather. A static orbit serves reduced-motion, Save-Data and WebGL fallback visitors. The primary action carries circle creation through the two onboarding steps and opens the existing creation sheet.

Home gives shared focus the first card, with the saved session duration and direct create and join actions. Daily balance and the evening reflection use the same category colors and icons as goals and weekly analytics. Weekly charts label recorded, unrecorded and upcoming days, and explain the existing four-point daily score and category averages.

In the lobby and during a real session, the Living Circle places one light per member in join order. Presence comes from Firestore membership and heartbeats, and the countdown uses the existing server-adjusted session clock. The ring completes before the summary appears after a full session. Settings groups the profile and language, focus preferences, and privacy controls. Data deletion uses the existing confirmation and account cleanup flow.

The shared palette pairs warm paper with a forest green focus surface. The runtime tokens include category colors, typography, spacing, radii, motion, focus states, and responsive layouts. The app uses self-hosted IBM Plex Sans Arabic and directional CSS. Navigation moves from a bottom bar to the header at 760 px. Circle, settings and week layouts expand at 860 px, and the dashboard becomes a two-column layout at 960 px.

## Jury walkthrough

Open **Watch the demo** on the landing or visit `/demo`. Create a sample circle, add sample participants, and start the 12-second focus preview. The completion view shows sample daily balance and links to the sample week. **Back to the interactive landing** returns to the particle experience. The walkthrough labels the sample data throughout, and its steps run locally without an account.

## Screenshots

The original captures came from the working tree. The matching redesigned captures use the same viewport sizes. The updated landing captures show the static orbit.

| Screen | Original | Redesigned |
| --- | --- | --- |
| English landing, desktop | [Before](docs/design/before-landing.jpg) | [After](docs/design/after-landing.jpg) |
| Arabic landing, mobile | [Before](docs/design/before-landing-ar.jpg) | [After](docs/design/after-landing-ar.jpg) |
| Dashboard, desktop | [Before](docs/design/before-home.jpg) | [After](docs/design/after-home.jpg) |
| Sample week, desktop | [Before](docs/design/before-week.jpg) | [After](docs/design/after-week.jpg) |

Additional captures include [Arabic onboarding](docs/design/after-start-ar.jpg), [French settings](docs/design/after-settings-fr.jpg), [the jury demo](docs/design/after-demo.jpg), [a solo session](docs/design/after-session.jpg), and [a synchronized session with two members](docs/design/after-session-together.jpg).

## Verification

Chromium exercised the landing, onboarding, dashboard, lobby, live session, settings, help, weekly analytics, and demo in Arabic, French and English. The responsive checks covered 320, 360, 390, 412, 768, 1024, and 1440 px. The browser suite also exercises offline check-in and PWA behavior, and uses two independent browser contexts to check real member arrival, timer synchronization, presence transitions, and counting a completed session once.

Checked contrast ratios include 13.89 for ink on paper, 5.86 for muted text on paper, 5.30 for white on primary teal, and 12.03 for mint on dark forest. Category accents on their tints range from 3.88 to 4.38 and accompany text labels.

| Command | Result |
| --- | --- |
| `npm run lint` | Passed |
| `npm test` | 173 passed |
| `npm run test:rules` | 72 passed with the Firestore emulator |
| `npm run test:e2e` | 26 passed in Chromium, including all three Fast 3G scenarios below the 2.5-second LCP threshold |
| `npm run build` | Passed with a size warning for the lazy app chunk |
| `npm run budget` | Landing JavaScript measured 25.43 kB gzip against the 35 kB budget, excluding React |
| `git diff --check` | Passed |

## Modified files

| Area | Files |
| --- | --- |
| Design system and shared UI | `src/styles/{tokens,base,fonts,ui,app,landing}.css`, `src/ui/{Brand,LivingCircle,Icon,controls,surfaces}.jsx` |
| Landing, routing and PWA | `src/landing/{Landing,StaticScenes}.jsx`, `src/landing/{dots,motion,scenes}.js`, `src/{main.jsx,routes.js}`, `src/app/AppRoot.jsx`, `index.html`, `vite.config.js`, `public/manifest.webmanifest` |
| Onboarding and focus | `src/app/pages/{Start,Goals,Home,Circle,Session}.jsx`, `src/app/sheets/SummarySheet.jsx` |
| Analytics, settings and demo | `src/app/pages/{Week,Settings,Demo}.jsx`, `src/lib/score.js` |
| Localization | `src/i18n/{ar,en,fr}.json`, `src/i18n/index.jsx`, `Daira-Design-System/copy.md` |
| Verification | `tests/e2e/{app,circle,create,landing,pwa,responsive}.spec.js`, `tests/unit/{i18n,motion,week}.test.js`, `docs/design/` |

## Remaining verification and tradeoffs

- Browser verification used Chromium and local Firebase emulators. Physical iOS and Android hardware, Safari behavior, and real-world connection and battery performance remain unverified.
- The landing uses pointer and touch interaction. In-session presence reflects page visibility and heartbeats. Device tilt and movement sensing are outside this iteration.
- The repository has no dedicated type-check command. Vite reports a size warning for the lazy application chunk containing Firebase.

## Suggested commits

1. `feat(design): establish Daira’s visual system and particle landing`
2. `feat(app): redesign onboarding, focus, Living Circle, analytics and settings`
3. `feat(demo): add an isolated jury walkthrough`
4. `test(ui): verify responsive and localized study flows`
