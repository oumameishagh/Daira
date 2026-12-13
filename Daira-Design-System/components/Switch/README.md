# Switch

A settings row whose whole 48px height toggles a switch: `primary` when on, `muted` when off.

**Provide:** `label`, `checked`/`onChange` or `defaultChecked`.

- Used for “Pause motion” in Settings, stored per device. When on, add `dr-still` to `<html>`: nothing breathes, drifts or turns.
- The thumb sits at inline-start when off and moves to inline-end when on, so it mirrors in Arabic.
- Don't use a switch for choices that need a save button; it applies at once.
