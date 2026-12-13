# StreakDots

Seven day dots, Monday to Sunday: a filled `teal` dot is a 4/4 day, a half-filled dot is 2 or 3, an empty ring is 0 or 1.

**Provide:** `days` (seven scores 0–4, or `null` for days still to come), short `labels`, and `label` (the streak sentence) for screen readers.

- Lives in the streak card on «أسبوعي», under «{n} أيام متوازنة متتالية».
- A streak is consecutive 4/4 days ending today or yesterday. Never announce a lost streak.
- The half dot fills from inline-start, so it mirrors in Arabic.
