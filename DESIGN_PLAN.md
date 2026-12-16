# Daira redesign plan

## Repository audit

Daira is a React and Vite PWA with a custom router. The landing ships separately from the Firebase application and uses a WebGL2 particle field shared across five scroll scenes. It already has a static fallback, pre-rendered headline, and an animation budget. The app covers onboarding, a dashboard, circle creation and joining, a synchronized focus and break timer, daily reflection, weekly balance, settings, and a help page. Arabic, French, and English share translation keys and directional formatting helpers.

The existing dashboard leads with the daily score and places circle actions below it. App layouts use a narrow content column even on wide screens. The old landing requires scrolling or reading past the stillness exercise to understand the product, and its mobile composition leaves little room for a primary action. The weekly view shows percentages without the denominator and styles a past day with no entry like a recorded zero. Onboarding and settings already perform real writes but offer little context around the choices.

## Implementation

1. Establish shared paper, ink, teal, and category colors with accessible interactive states, self-hosted Plex fonts, a desktop app header and mobile bottom navigation, and reduced-motion defaults.
2. Put the value proposition and primary action first on the landing. Give the existing particle field a contained dark stage with pointer and touch interaction. Keep the scroll story and static fallback. Match the pre-rendered hero to the interactive layout.
3. Give onboarding two visible steps. Lead the dashboard with the focus pattern, study circle actions, then daily balance and reflection. Reuse the current create and join flows.
4. Turn real membership and presence into orbiting points. Move the points to their new positions on arrival. Use the existing server-timed session, phase writes, and tally for focus, break, and completion.
5. Add readable day states and category completion explanations to the weekly page. Group settings around profile, focus and balance, and privacy. Preserve existing data deletion and persistence behavior.
6. Offer a labeled, local jury walkthrough on a separate route. Keep sample members and statistics in memory and link to the existing sample week.
7. Compare original and updated browser captures, check Arabic, French and English at the seven requested widths, and run unit, rules, browser, lint, build and bundle-budget commands where available.

Use the existing Firestore rules, schema, authentication and session protocol as the source of truth. Keep the weekly averages and points calculation and give each day a separately labeled recording state. Use pointer and touch on the landing and page visibility for in-session presence. Route the landing's create action through onboarding to the existing creation sheet. Let the jury advance an isolated sample circle manually and play a short, automatically completing focus preview before opening the sample analytics.
