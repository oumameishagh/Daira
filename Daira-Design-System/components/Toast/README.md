# Toast

A card-style message at the top centre with a 10px status dot, gone after `duration-toast` (3 s).

**Provide:** the text as children and `status` for the dot (`left` grey, `focus` teal, `break` amber, `offline`). Render toasts inside a `div.dr-toast-region`, which pins them to the top centre.

- Session: «{name} · خارج الدائرة» (grey dot) and «{name} · داخل الدائرة من جديد» (teal dot), shown to the others.
- «تم نسخ الرمز» when sharing falls back to copying.
- One toast at a time; never stack them, never use them for errors that need action.
