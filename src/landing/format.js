/* Seconds of stillness as 00.0 for the counter (brief §7); it stops at 99.9 so it keeps its circle. */
export function fmtStill(s) {
  const v = Math.min(99.9, Math.floor(Math.max(0, s) * 10) / 10);
  return v.toFixed(1).padStart(4, '0');
}
