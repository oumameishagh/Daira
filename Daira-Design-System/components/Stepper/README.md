# Stepper

“−  value  +” with 44px round buttons and the value in IBM Plex Mono 20px, for hours of study, sleep and phone-free time.

**Provide:** `value`/`onChange` (or `defaultValue`), `min`, `max`, `step`, a `label` (the accessible name of the group), localized `decreaseLabel`/`increaseLabel`, and optionally `unit` or `format`. Place the visible label yourself, beside or above the control.

- Ranges from the brief: study 1–8 h (step 0.5, default 3), sleep goal 5–10 (default 7), phone-free 0.5–4 (default 1); evening check-in sleep 0–12 and phone-free 0–6, both step 0.5.
- The buttons dim at `min` and `max`; the value never leaves the range.
- In Arabic the − sits on the right: the row mirrors, the number does not.
- Don't use a stepper for choices (use `SegmentedControl` for 25/5 · 50/10) or for free numbers.
