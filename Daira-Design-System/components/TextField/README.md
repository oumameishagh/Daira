# TextField

A 48px text input on `card` with a label above and, when needed, a one-sentence error below.

**Provide:** `label`, `placeholder`, `value`/`onChange` or `defaultValue`, `maxLength`, `error`, and any input attribute (`autoFocus`, `required`).

- Welcome: the name field (1–20 characters, autofocus, placeholder “Mariam” / «مريم»). An empty submit shows «اكتب اسمك أولًا.» and does not continue.
- Create sheet: the circle name (1–24 characters).
- The error says what to do in one sentence, in `ink-70`, after a `grey` dot. Don't disable the button instead of explaining.
