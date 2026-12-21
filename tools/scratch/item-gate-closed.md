
## Committed-tree item workflow gate (2026-10-01)

- [x] Repair stale item-workflow expectations against landed v3.3.8 behavior: summoned-elemental owner filter, potion/scroll decks and default-generator RNG, six MWL cooldown/turn markers, and mandatory scroll talent contexts. Paid/free/refused hook counts are asserted. The gate exposed a real BeaconOfReturning anchor regression: setting now retains the spell and runs no spell talents; returning still consumes it and runs the recipe's 1/3-chance hook. Verified on the isolated committed tree with typecheck, build, full item workflow suite and a browser anchor/return check; coverage records both the gate and corrected behavior.
