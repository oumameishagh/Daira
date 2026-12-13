# BottomSheet

A `card` sheet rising from the bottom edge, top corners `radius-card`, a small handle, over an `ink-20` scrim.

**Provide:** `open`, `title`, `onClose` (called on Escape and scrim tap), and the content as children. `inline` renders it in place without the scrim, for static layouts.

- Sheets in the brief: Create or join a circle, Session summary («انتهت الجلسة»), Evening check-in («كيف كان يومك؟»), and the confirm sheets (leave circle, end session, delete my data).
- Put the primary action last, full width; the secondary under it.
- In the Session summary, show «العودة هي ما يهم.» only if the user left at least once. Never a reproach.
- The stat labels in this preview are placeholders: the brief gives no strings for them yet.
