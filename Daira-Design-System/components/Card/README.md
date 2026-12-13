# Card

The one container: `card` surface, `radius-card` (16px), 1px `hairline` border, `space-4` padding, no shadow.

**Provide:** children; `onClick` turns the whole card into a button (Home's circle cards open `/circle/:code`; the today card opens `/week`).

- Home: the today card, the evening check-in card («كيف كان يومك؟» + «أجب عن سؤالين»), one card per circle.
- Circle page: the challenge card; My week: score, streak and challenge cards.
- Stack cards with `space-4` between them. Don't nest cards, add shadows, or colour a card's edge.
