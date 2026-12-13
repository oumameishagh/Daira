# CodeChip

A circle code in IBM Plex Mono inside an outlined pill; with `onShare` it becomes a share button.

**Provide:** `code`; `onShare` and a localized `shareLabel` when it shares.

- Home circle cards show the plain chip; the Circle page's top bar shows it with the share icon.
- Sharing uses the Web Share API with “Join my Daira circle: CODE”; the fallback copies and shows the «تم نسخ الرمز» toast.
- The code stays LTR in every language. Its hit area reaches 48px even though the chip is 28px.
