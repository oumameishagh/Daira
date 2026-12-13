# MiniWheel

The balance wheel: four arcs of dots (study `teal`, breaks `amber`, sleep `violet`, phone-free `rose`) with 3° gaps, each filled in proportion to progress toward that goal; unfilled dots are `ink-15`.

**Provide:** `values` (0–1 each: `study`, `breaks`, `sleep`, `phoneFree`), `labels` to show the icon legend, optional `details` (“2h10 / 3h”), `size`, `dots` (160 mini, 400 for the week wheel), and `label` for screen readers (“3/4”).

- Home's today card: the wheel at inline-start, the score «3/4» (IBM Plex Mono 28px) and one line per goal beside it. Goals preview it live.
- My week: `dots={400}` at a larger size, each arc filled to the week's average.
- Always show the legend or the goal lines with icons and words next to the wheel: colour is never the only cue.
