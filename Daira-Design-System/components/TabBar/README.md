# TabBar

Three tabs at the bottom: Home, My week, Settings. 64px plus the safe-area inset, on `paper`, with a 1px `wood-40` hairline on top; 22px outline icons over 11px labels; the active tab is `primary`, the others `muted`.

**Provide:** `items` (`key`, localized `label`, `icon`, `href`), `active`/`onChange`, `fixed` to pin it to the bottom, and a `label` for the `nav`.

- Shown on Home, Circle, My week and Settings; hidden on the landing, onboarding and the Session.
- The order mirrors in Arabic (Home on the right).
- The Arabic labels «الرئيسية» and «الإعدادات» are proposals; the brief's strings table has only «أسبوعي».
