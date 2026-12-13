# SegmentedControl

A pill row of two or three exclusive choices; the selected one is filled `primary`.

**Provide:** `options` (`value`, `label`, optional `lang`), `value`/`onChange` or `defaultValue`, and a `label` for the group. `block` stretches it to full width.

- Session length: 25/5 · 50/10, defaulting to the user's pattern.
- Language: ع · FR · EN, preselected from `navigator.language`; switching re-renders the page and its direction at once.
- The tabs at the top of the Create / Join sheet.
- Keep it to two or three short options. More than three is a list.
