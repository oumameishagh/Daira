/* Share a circle code: the phone's share sheet when there is one, otherwise copy the text.
   Resolves 'shared', 'copied', 'cancelled' (the share sheet was closed) or 'failed'.
   Web Share and the Clipboard API exist only on https or localhost; a phone testing over the LAN
   (http://192.168.x.x) gets the old execCommand copy instead. */
export async function shareText(text) {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
      // NotAllowedError and friends: fall through to copying
    }
  }
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch { /* try the old way */ }
  }
  return legacyCopy(text) ? 'copied' : 'failed';
}

function legacyCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;inset-block-start:0;opacity:0;pointer-events:none';
  const prev = document.activeElement;
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  area.remove();
  if (prev && prev.focus) prev.focus();
  return ok;
}
