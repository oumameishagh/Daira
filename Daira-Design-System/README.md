Daira (دائرة, “circle”) lets students study together in circles with their phones down. Friends join a circle with a code and share one timer and one break. If someone leaves the app, the circle sees it and waits: no punishment. Daira rewards balance (study, breaks, sleep, phone-free time), not hours, and you only ever compete with your own best week.

**Tagline:** “Study with others. Compete only with yourself.” **Principle:** “Presence without pressure.”

The feeling is calm, warm, literate and premium: ink on paper, not neon in space. It comes from the wooden *lawh* of Mauritania's mahadras: one thing to look at, no notifications. Nothing loud, nothing busy.

## Principles

- **Presence without pressure.** Show who is here; never shame who is not. Leaving is absence, not failure: a member who leaves turns `grey`, drifts out, and the circle waits.
- **Balance, not hours.** Four goals always appear together, each with its colour, icon and word: study (`goal-study`, book), breaks (`goal-breaks`, cup), sleep (`goal-sleep`, moon), phone-free (`goal-phone-free`, phone-off).
- **Compete only with yourself.** Compare a week with the user's best week. Never build a leaderboard, rank, or “ahead of 80% of students”.
- **One thing to look at.** One primary action per screen. The session screen is a ring, a time and a line of text.

## Voice and copy

- Write short, welcoming sentences. Save exclamation points for moments worth celebrating, such as finishing a session.
- Acknowledge interruptions and make it easy to come back. «المقاطعات جزء من اليوم. يمكنك دائمًا أن تعود إلى تركيزك.» / “Life interrupts. You can always find your focus again.”
- Use gender-neutral Arabic presence labels such as «{name} · خارج شاشة الجلسة».
- Tell people what happened and give them a next step. «لم نجد دائرة بهذا الرمز. تأكّد من الرمز الذي شاركه معك صديقك.»
- Give instructions with gentle imperatives. «ضع هاتفك جانبًا واترك هذه الشاشة مفتوحة. لنبدأ معًا.» / “Set your phone down and leave this screen open. Let’s get started together.”
- Sentence case in French and English: “Start session”, “Join with a code”.
- Arabic (RTL) is the main language; French and English are full translations, not afterthoughts. Every string lives in `src/i18n/{ar,fr,en}.json`; the Copy section lists them.
- Numbers use Western digits in every language and stay LTR inside `<bdi>`: «38:12», «22/28», «K7M2».

## Colour

- Set every page on `paper`; put grouped content on `card` with a 1px `hairline` border.
- Set text in `ink`, secondary text in `muted`, field errors in `ink-70`. These are the only text colours on `paper` and `card`, plus `primary` for text that must read as teal (links, “3 studying now”, text buttons).
- Use `primary` (with `on-primary` text) for the one primary action on a screen and for the active tab. Hover is `primary-hover`.
- Use `teal`, `amber`, `violet`, `rose` and `grey` for dots, arcs, icons and fills, never for body text: `teal`, `amber`, `rose` and `grey` fall under 4.5:1 on `paper`. `teal` may set text at 24px and above (the ring fill, large numerals).
- Pair every colour with an icon and a word. The goal wheel always has its legend; a `grey` member always has «خارج الدائرة» next to it. `grey` and `teal` differ in hue more than lightness, so the word and the 14px drift carry the meaning.
- **No red anywhere.** Not for errors, not for leaving, not for a missed day. Errors are `ink-70` text after a small `grey` dot.
- `wood` is decoration only: the sukūn ring and hairlines (`wood-40` on the tab bar).
- One theme, Paper. There is no dark mode in the brief; do not invent one.

| Goal | Colour token | Icon | Arabic · French · English |
|---|---|---|---|
| Study | `goal-study` (`teal`) | `book` | دراسة · Étude · Study |
| Breaks | `goal-breaks` (`amber`) | `cup` | استراحة · Pauses · Breaks |
| Sleep | `goal-sleep` (`violet`) | `moon` | نوم · Sommeil · Sleep |
| Phone-free | `goal-phone-free` (`rose`) | `device-mobile-off` | بلا هاتف · Sans téléphone · Phone-free |

| Member status | Token | Shown as |
|---|---|---|
| In focus | `status-focus` | `teal` cluster |
| On break | `status-break` | `amber` cluster |
| Out of the circle | `status-left` | `grey` cluster, drifted 14px outward, label «خارج الدائرة» |
| Offline | `status-offline` | `ink-20` cluster |
| Idle (on the circle page) | `ink` | resting ink cluster |

## Type

- Set all UI, Arabic and Latin, in IBM Plex Sans Arabic (`font-sans`): 400 for text, 500 for buttons and labels, 600 for titles.
- Set every number, timer, score and code in IBM Plex Mono (`font-mono`), 400 or 500: `timer` 56px, `score-xl` 44px, `code-xl` 40px with 0.2em tracking, `stat` 32px, `numeral` 28px, `stepper-value` 20px, `mono-sm` 14px.
- Use Reem Kufi (`font-kufi`, 600) only for the large «دائرة» wordmark. Never for UI text.
- App scale: `title` 28 (onboarding titles), `greeting` 24 (greeting and sheet titles), `card-title` 18 (circle names), `button` 16, `body` 16, `body-sm` 14 (instruction line, toasts), `tab-label` 11.
- Landing scale: `hero` 88 desktop / `hero-mobile` 56 (both clamp: 44–88px and 40–56px), `section-title` 52 (clamp 30–52px), `lede` 18 in `muted`, `hint` 12 mono uppercase in Latin with 0.12em tracking at 55% opacity.
- Give Arabic room: keep line-height at 1.3 or more for any line that can wrap.
- Load the fonts from Google Fonts with `display=swap` in the product, only the listed weights (Plex Sans Arabic 400/500/600, Plex Mono 400/500, Reem Kufi 600). This system carries the same faces as woff2 files under `fonts/`.

## The dot language

Everything that shows progress or presence is built from small ink dots arranged in rings: the timer, the logo's idea, the balance wheel, member avatars, the loader.

- **Start at 12 o'clock.** Fill clockwise in LTR and counter-clockwise in Arabic (RTL).
- **Unlit dots** are `ink-15`; **resting dots** are `ink`; **lit dots** take the goal or phase colour. Idle rings are `ink-20`.
- **Dots are slightly uneven**, like ink: vary each dot's size a little from a stable seed (`r2 = fract(sin(r × 91.7) × 43758.5453)`), never randomly per frame.
- **Counts are fixed**: `dots-cluster` 24 per member, `dots-loader` 60, `dots-welcome` 120, `dots-mini-wheel` 160, `dots-empty` 200, `dots-idle-ring` 300 (the 50-minute timer: one dot per 10 seconds; 150 for 25 minutes), `dots-week-wheel` 400. No app screen exceeds `dots-screen-max` (600). The landing's WebGL field is the exception (6,000 desktop, 3,500 tablet, 2,200 mobile, 1,200 on Save-Data).
- **Member clusters**: 24 dots in a small ring around the member's initial, placed on a circle just outside the main ring, coloured by status.
- **The sukūn** (the small circle that tells an Arabic letter “be still”) is the `wood` ring at the centre of the logo and the point the landing's dots collapse into before the CTA.
- Build rings in SVG (app) or WebGL points (landing). Never as images.

## Layout and spacing

- Design mobile first at 390×844. Centre content at `size-content` (560px) with `space-5` (20px) inline padding.
- Pad cards with `space-4`; separate cards with `space-4` and page sections with `space-6`.
- Keep every tap target at `size-tap` (48px) or more; buttons are exactly 48px tall.
- The tab bar is `size-tab-bar` (64px) plus `env(safe-area-inset-bottom)`, on `paper` with a 1px `wood-40` top hairline. Sticky actions (Circle's «ابدأ الجلسة») sit just above it.
- Landing, desktop (1024px and up): header `size-header` (72px) with `space-8` inline padding; text block at `space-16` from inline-start, max `size-text-block` (420px), vertically centred; the shape centre at 58% width (42% in RTL), 50% height. At 700px and below: shape at 50% / 38%, text at the bottom with `space-5` inline and `space-8` bottom.

## Surfaces, borders, radii, shadows

- Cards: `card`, `radius-card` (16px), 1px `hairline`, `space-4` padding, **no shadow**.
- Bottom sheets: `card` with `radius-card` top corners, a 36×4 `ink-20` handle, `space-5` padding, over an `ink-20` scrim.
- Toasts: card style at the top centre, a `size-status-dot` dot before the text, gone after `duration-toast`.
- Buttons, chips, segmented controls and progress bars use `radius-pill`; dots, avatars and stepper buttons use `radius-round`.
- The only shadow is `glow-cta`, once, on the landing CTA. No heavy shadows, no glassmorphism, no gradients.
- **Paper grain**: a fixed `body::after` overlay, `pointer-events: none`, an inline SVG (240×240, `feTurbulence` fractalNoise, baseFrequency 0.9, numOctaves 2, stitchTiles stitch) at opacity 0.06 with `mix-blend-mode: multiply`.

## Motion

- Move slowly and once. Ease with `ease-calm`.
- A member leaving drifts 14px outward over `duration-drift`; coming back, one pulse (scale 1.15 → 1) over `duration-pulse`. Never shake, never flash.
- The break ring breathes (scale 1 → 1.04 → 1) over `duration-breathe`.
- Hover changes colour over `duration-hover`.
- Under `prefers-reduced-motion`, or when “Pause motion” is on (stored per device), nothing breathes, drifts or turns: colours and labels still change. The landing then shows static SVG shapes instead of the canvas.

## States, focus and feedback

- **Focus**: a 2px solid `teal` outline with a 3px offset on every interactive element (3.9:1 on `paper`, 4.2:1 on `card`).
- **Hover** on primary: `primary-hover`.
- **Loading**: the `Loader`, a 60-dot ring slowly turning. No spinners, no skeleton shimmer.
- **Errors**: one sentence in `ink-70` after a small `grey` dot, under the field.
- **Empty states**: a calm ring of dots, one title, one line, the two actions. «ابدأ دائرتك الأولى» / «ادرس مع أصدقائك، والهواتف على الطاولة.»
- **Celebration**: one ripple of dots, once, and a `primary` chip («رقم قياسي شخصي جديد»). No confetti.

## Iconography

- Use Tabler outline icons: 24px grid, stroke 2, round caps and joins, drawn in `currentColor`. The set lives in Icons and in the `Icon` component: `home`, `chart-donut`, `settings`, `book`, `cup`, `moon`, `device-mobile-off`, `share`, `arrow-left`, `arrow-right`, `dots-vertical`, `minus`, `plus`, `copy`, `check`.
- Tab icons are `size-icon` (22px) above an 11px label. Put a word next to every icon except the stepper's − and + (which carry an accessible label).
- The back arrow points to inline-start: `arrow-right` in Arabic, `arrow-left` in French and English (`Icon name="arrow-back"` flips for you).
- No emoji, no illustrations, no stock photos, no 3D renders.

## Logo

- The mark: a `teal` ring (radius 11, stroke 2.4) drawn as a 270° arc from 12 o'clock with round caps, and a `wood` sukūn ring (radius 3.6, stroke 1.6) at its centre, on a 28×28 box. Use `daira-mark.svg`.
- The lockup sets “Daira” (600, 18px, `ink`) and «دائرة» (400, 14px, `muted`) beside the mark. It sits at the left in LTR (`daira-lockup.svg`) and the right in RTL (`daira-lockup-rtl.svg`).
- Never recolour, outline, rotate or animate the mark. The large wordmark «دائرة» (`daira-wordmark-ar.svg`) is Reem Kufi 600 in `ink`.

## Right to left

- Write every layout rule with logical properties (`margin-inline-start`, `inset-inline-end`, `padding-inline`) so Arabic mirrors for free.
- Update `<html lang dir>` live when the language changes.
- Mirror direction-bearing things: the back arrow, ring fill direction, the logo's position. Do not mirror numbers, codes or the logo mark itself.

## Accessibility and low data

- All text is real DOM text; canvases and dot SVGs are decorative (`aria-hidden`) with the meaning repeated in text.
- Text holds 4.5:1 on its ground (see each token's note); the `grey` state always has a word.
- On Save-Data, `slow-2g`/`2g`, or reduced motion: no canvas and no physics; show the final shape as a static SVG.
- The landing stays light: no three.js, no video, no images, landing JS ≤ 35 KB gzipped.

## Never

Stock photos, 3D renders, gradients, glassmorphism, neon, confetti, leaderboards, red, streak-loss warnings, guilt-inducing language, dark patterns, badges that count hours.

## Components

The components are React 18 function components on `window.Daira` (`components/bundle.js`), styled by `components/bundle.css` on top of the tokens. They are written with logical properties and read `dir` from the page.

- Actions: `Button`.
- Inputs: `Stepper`, `SegmentedControl`, `CodeInput`, `TextField`, `Switch`.
- Surfaces: `Card`, `BottomSheet`, `Toast`.
- Status: `Chip`, `CodeChip`, `LiveBadge`, `ProgressBar`, `Avatar`.
- Dots: `DotRing`, `MemberCluster`, `MiniWheel`, `StreakDots`, `Loader`.
- Navigation: `TabBar`. Foundations: `Icon`.
