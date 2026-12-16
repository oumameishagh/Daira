/* The order in which the phones in the session take turns to write for the circle (lib/turns.js), from the
   last render in which the session was live: at its end everyone reads idle, and the order must not empty
   just when the last phase and the weekly count are written. A ref written after each render, never during
   it, and never a reason to re-run an effect: a change of order must not restart or delay a write. */
import { useLayoutEffect, useRef } from 'react';
import { turnOrder } from '../../lib/turns.js';

export function useTurnOrder(people, live) {
  const order = useRef([]);
  useLayoutEffect(() => { if (live) order.current = turnOrder(people); });
  return order;
}
