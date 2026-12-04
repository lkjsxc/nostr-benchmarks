# Failure-accounting check

Not a performance measurement. On a fresh clone, `SAMPLE_TIMEOUT_MS=1 SCENARIO_ROUNDS=1 SCENARIO_RESULTS_DIR=/tmp/nostr-forced-timeout npm run scenario` deliberately timed out all three arms. The command returned nonzero, and [all three timeout records](forced-timeout.jsonl) were written. The standard 30-second deadline was used for all recorded performance measurements. Both standard benchmark commands exited zero; the subsequent `npm audit --audit-level=high` exited zero.
