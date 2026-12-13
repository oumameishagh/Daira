# MemberCluster

A member as 24 dots in a small ring around their initial, coloured by status.

**Provide:** `initial`, `status` (`focus` teal, `break` amber, `left` grey, `offline` `ink-20`, `idle` ink), `size` (44px in the session ring), and `label` («عائشة · خارج الدائرة») for screen readers.

- `DotRing` places clusters for you; use this alone in lists or legends.
- When the status goes from `left` back to anything else, the cluster pulses once (scale 1.15 → 1).
- `grey` and `teal` are close in lightness, so a cluster never stands alone: the toast and the members list name the state.
