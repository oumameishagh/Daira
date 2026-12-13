# CodeInput

Four boxes for a circle code (IBM Plex Mono 28px), auto-uppercase; pasting fills all four; always laid out LTR.

**Provide:** `value`/`onChange` (or `defaultValue`), `label` (accessible name), and `error` with one of the brief's sentences: `no_circle` or `full`.

- Codes use `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no 0/O, 1/I/L); validate on the fourth character.
- The error is `ink-70` text after a small `grey` dot. Never red, never a shake.
- Focus moves forward as you type and back on Backspace.
