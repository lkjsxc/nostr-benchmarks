# Results

Median / observed min / max (successful / attempted samples). Lower time and higher receipt rate are faster. See environment.json and runs.jsonl.

## Local relay client

| Operation | lava89lib PRERELEASE | nostr-tools | NDK | Fastest measured |
|---|---:|---:|---:|---|
| Client readiness (ms) | 17.60 / 16.00 / 22.00 (7/7) | 2.60 / 2.30 / 4.00 (7/7) | 3.60 / 2.90 / 4.20 (7/7) | nostr-tools |
| Construction to first valid event (ms) | 26.40 / 24.70 / 32.40 (7/7) | 6.70 / 6.40 / 9.70 (7/7) | 15.80 / 14.60 / 24.10 (7/7) | nostr-tools |
| Subscribe to first valid event (ms) | 7.20 / 6.60 / 9.80 (7/7) | 4.10 / 3.90 / 6.60 (7/7) | 12.00 / 11.00 / 16.50 (7/7) | nostr-tools |
| 320: first accepted (ms) | 8.00 / 6.50 / 14.00 (7/7) | 13.40 / 10.70 / 19.10 (7/7) | 21.30 / 16.40 / 33.10 (7/7) | lava89lib |
| 320: 10th accepted (ms) | 11.20 / 9.30 / 23.20 (7/7) | 17.60 / 14.60 / 26.50 (7/7) | 26.70 / 21.10 / 40.60 (7/7) | lava89lib |
| 320: 100th accepted (ms) | 33.40 / 29.20 / 64.20 (7/7) | 55.90 / 49.90 / 103.70 (7/7) | 73.50 / 62.40 / 101.00 (7/7) | lava89lib |
| 320 verified receipts (ms) | 81.00 / 71.80 / 145.00 (7/7) | 142.80 / 128.60 / 238.20 (7/7) | 203.30 / 157.10 / 266.00 (7/7) | lava89lib |
| 320 receipt rate (events/s) | 3950.62 / 2206.90 / 4456.82 (7/7) | 2240.90 / 1343.41 / 2488.34 (7/7) | 1574.03 / 1203.01 / 2036.92 (7/7) | lava89lib |
| 2,000: first accepted (ms) | 8.10 / 7.80 / 9.20 (7/7) | 22.20 / 18.70 / 28.00 (7/7) | 31.20 / 28.70 / 40.60 (7/7) | lava89lib |
| 2,000: 10th accepted (ms) | 11.70 / 10.90 / 13.90 (7/7) | 26.60 / 24.50 / 33.40 (7/7) | 37.80 / 33.90 / 48.00 (7/7) | lava89lib |
| 2,000: 100th accepted (ms) | 37.80 / 33.30 / 40.30 (7/7) | 74.20 / 64.20 / 81.50 (7/7) | 90.60 / 79.80 / 115.40 (7/7) | lava89lib |
| 2,000 verified receipts (ms) | 433.90 / 399.00 / 486.90 (7/7) | 818.90 / 772.70 / 883.10 (7/7) | 1140.50 / 1070.00 / 1234.80 (7/7) | lava89lib |
| 2,000 receipt rate (events/s) | 4609.36 / 4107.62 / 5012.53 (7/7) | 2442.30 / 2264.75 / 2588.33 (7/7) | 1753.62 / 1619.70 / 1869.16 (7/7) | lava89lib |
| Signed publish to OK (ms) | 9.90 / 9.30 / 13.60 (7/7) | 4.30 / 3.50 / 8.10 (7/7) | 12.20 / 11.60 / 20.90 (7/7) | nostr-tools |

## Verification only

| Operation | lava89lib PRERELEASE | nostr-tools | NDK | Fastest measured |
|---|---:|---:|---:|---|
| 352 mixed verdicts (ms) | N/A | 97.00 / 90.70 / 194.30 (7/7) | 122.20 / 104.00 / 142.60 (7/7) | nostr-tools |
| 2,200 mixed verdicts (ms) | N/A | 591.40 / 518.90 / 704.00 (7/7) | 713.10 / 645.00 / 1025.30 (7/7) | nostr-tools |

## Package size

| Package | Browser assets gzip (bytes) | npm tarball (bytes) |
|---|---:|---:|
| lava89lib PRERELEASE | 403494 | 490258 |
| nostr-tools | 15123 | 1138700 |
| ndk | 116989 | 901734 |

## Sample outcomes

133 / 133 successful. Failures/timeouts: 0. See runs.jsonl for errors and relay observations.
