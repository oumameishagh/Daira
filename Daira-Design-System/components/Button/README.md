# Button

A 48px pill button in three variants: `primary`, `secondary` and `text`.

**Provide:** the label as children (verb first, sentence case in FR/EN: “Start session”), `variant`, optional `icon` (an `Icon` name), `block` for full width, any button attribute (`onClick`, `disabled`, `type`). `size="sm"` is only for the landing header's “Open Daira” (15px, padding 10px 18px).

- Use one `primary` per screen, for the thing the screen is for: «ابدأ الجلسة», «متابعة», «حفظ».
- Pair `primary` with `secondary` when two actions are equal siblings («إنشاء دائرة» + «الانضمام برمز» on Home).
- Use `text` for light, secondary actions: «فتح الدائرة», «إنهاء الجلسة».
- The sticky «ابدأ الجلسة» on the Circle page is `block`, above the tab bar.
- Don't put two primaries side by side, don't add icons to every button, and never style a destructive action in red: «حذف بياناتي» is `secondary` and opens a confirm sheet.
