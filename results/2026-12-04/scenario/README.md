# Warm multi-relay timeline

9 rounds per client; median / observed min / max (not p95), (successful / attempted). See environment.json and runs.jsonl.

| Metric | lava89lib PRERELEASE | nostr-tools | NDK |
|---|---:|---:|---:|
| First useful event (ms) | 165.30 / 130.20 / 182.40 (9/9) | 16.60 / 14.50 / 19.90 (9/9) | 17.70 / 15.20 / 19.00 (9/9) |
| 10th accepted event (ms) | 171.90 / 137.90 / 185.30 (9/9) | 23.50 / 19.20 / 26.60 (9/9) | 26.30 / 21.70 / 29.60 (9/9) |
| 100th accepted event (ms) | 254.00 / 219.00 / 268.80 (9/9) | 137.20 / 103.10 / 157.90 (9/9) | 123.10 / 102.20 / 154.50 (9/9) |
| All unique timeline events (ms) | 549.00 / 514.60 / 565.80 (9/9) | 401.30 / 399.30 / 403.80 (9/9) | 400.30 / 398.40 / 405.10 (9/9) |
| Steady receipt (unique events/s) | 466.02 / 465.06 / 466.88 (9/9) | 465.18 / 462.89 / 468.71 (9/9) | 467.61 / 463.61 / 469.08 (9/9) |
| Signed publish to all relay OKs (ms) | 161.40 / 158.70 / 164.30 (9/9) | 156.60 / 155.50 / 157.80 (9/9) | 159.40 / 156.40 / 162.20 (9/9) |

## Sample outcomes

27 / 27 successful. Failures/timeouts: 0. See runs.jsonl for errors and relay observations.
