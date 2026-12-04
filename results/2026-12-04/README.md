# Results

Median / min / max, milliseconds; lower is faster. See environment.json and runs.jsonl.

## Local relay client

| Operation | lava89lib PRERELEASE | nostr-tools | NDK | Fastest measured |
|---|---:|---:|---:|---|
| Client readiness (ms) | 26.70 / 18.80 / 41.40 | 4.50 / 3.00 / 5.80 | 5.40 / 4.40 / 8.00 | nostr-tools |
| Construction to first valid event (ms) | 33.50 / 29.10 / 47.20 | 9.80 / 7.60 / 12.20 | 22.40 / 17.90 / 25.10 | nostr-tools |
| Subscribe to first valid event (ms) | 9.40 / 7.90 / 12.60 | 6.50 / 4.20 / 7.70 | 17.90 / 13.70 / 19.50 | nostr-tools |
| 320 verified receipts (ms) | 117.80 / 77.00 / 200.40 | 225.30 / 165.00 / 339.10 | 265.60 / 183.00 / 366.70 | lava89lib |
| 2,000 verified receipts (ms) | 709.60 / 471.80 / 1093.10 | 1405.60 / 1045.20 / 1706.60 | 1680.40 / 1208.80 / 2435.40 | lava89lib |
| Signed publish to OK (ms) | 10.60 / 8.90 / 13.10 | 5.70 / 4.20 / 10.30 | 18.00 / 13.10 / 28.40 | nostr-tools |

## Verification only

| Operation | lava89lib PRERELEASE | nostr-tools | NDK | Fastest measured |
|---|---:|---:|---:|---|
| 352 mixed verdicts (ms) | N/A | 160.70 / 108.70 / 220.40 | 154.10 / 120.80 / 185.40 | ndk |
| 2,200 mixed verdicts (ms) | N/A | 810.70 / 703.10 / 1014.60 | 1087.80 / 854.80 / 1592.00 | nostr-tools |

## Package size

| Package | Browser assets gzip (bytes) | npm tarball (bytes) |
|---|---:|---:|
| lava89lib PRERELEASE | 403424 | 490258 |
| nostr-tools | 15057 | 1138700 |
| ndk | 116922 | 901734 |
