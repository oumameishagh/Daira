# DotRing

The heart of Daira: a ring of dots that fills from 12 o'clock (clockwise in LTR, counter-clockwise in Arabic), with member clusters around it and the time in its centre.

**Provide:** `progress` (0–1 of the current phase elapsed, computed from the circle's `startedAt`, never a local counter), `phase` (`focus`, `break`, `idle`), `dots`, `members` (`initial`, `status`, an accessible `label`), `size` (box in px, default 340), and the centre as children: `<bdi className="dr-timer">38:12</bdi>` and `<span className="dr-phase-label">تركيز</span>`.

- Session: one dot per 10 seconds, so 300 dots for a 50-minute focus and 150 for 25 minutes (`dots-idle-ring`).
- Focus lights `teal`. At the break the same ring turns `amber`, its lit dots now counting the break, and it breathes (1 → 1.04 → 1 over 4 s).
- Circle page: `phase="idle"`, 300 dots in `ink-20`, members in their status colours.
- A member who leaves turns `grey` and drifts 14px outward; coming back, one pulse. Pair it with the toast.
- Under reduced motion or `dr-still`: no breathing, no drift; colours and labels still change.
- The ring is decorative to screen readers; the time, phase and member list carry the meaning.
