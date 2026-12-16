/* Turns for the writes every phone in a session could make: a phase change, the circle's weekly +1
   (ADR-004). The phones studying take turns by uid, 1.5 s apart: the first writes at once, each next one
   only if the write has not shown up by then. One write instead of every phone racing the same
   transaction (which still guards against a second one). */

export const TURN_GAP_MS = 1500;

/* The turn order: the uids of the people studying (focus or break), sorted, so every phone agrees. */
export function turnOrder(people) {
  return (people || []).filter((p) => p.status === 'focus' || p.status === 'break').map((p) => p.id).sort();
}

/* How long `uid` waits before writing: its place in the order times the gap. A phone not in the order
   (it was out of the circle when the order was taken) goes after everyone in it. */
export function turnDelay(order, uid, gap = TURN_GAP_MS) {
  const i = order.indexOf(uid);
  return (i === -1 ? order.length : i) * gap;
}
