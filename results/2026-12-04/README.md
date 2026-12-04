# Results

Median / min / max, milliseconds; lower is faster. See environment.json and runs.jsonl.

## Local relay client

| Operation | lava89lib PRERELEASE | nostr-tools | NDK | Fastest measured |
|---|---:|---:|---:|---|
| Client readiness (ms) | 30.00 / 20.50 / 67.70 | 5.50 / 3.90 / 8.30 | 5.50 / 4.30 / 11.00 | nostr-tools |
| Construction to first valid event (ms) | 48.10 / 30.00 / 76.60 | 12.70 / 8.00 / 37.10 | 32.70 / 17.80 / 62.40 | nostr-tools |
| Subscribe to first valid event (ms) | 10.40 / 9.60 / 23.70 | 8.10 / 4.80 / 19.60 | 25.80 / 13.80 / 50.50 | nostr-tools |
| 320 verified receipts (ms) | 152.00 / 89.10 / 242.90 | 293.40 / 156.30 / 658.30 | 313.70 / 211.70 / 631.60 | lava89lib |
| 2,000 verified receipts (ms) | 762.10 / 566.50 / 1016.40 | 1495.50 / 1072.70 / 1850.00 | 2060.80 / 1477.50 / 2447.00 | lava89lib |
| Signed publish to OK (ms) | 19.90 / 9.80 / 30.20 | 8.20 / 5.10 / 19.00 | 19.90 / 13.10 / 34.60 | nostr-tools |

## Verification only

| Operation | lava89lib PRERELEASE | nostr-tools | NDK | Fastest measured |
|---|---:|---:|---:|---|
| 352 mixed verdicts (ms) | N/A | 176.70 / 107.90 / 233.90 | 204.80 / 130.90 / 368.20 | nostr-tools |
| 2,200 mixed verdicts (ms) | N/A | 982.20 / 772.10 / 1521.10 | 1245.30 / 867.10 / 1569.30 | nostr-tools |

## Package size

| Package | Browser assets gzip (bytes) | npm tarball (bytes) |
|---|---:|---:|
| lava89lib PRERELEASE | 403424 | 490258 |
| nostr-tools | 15057 | 1138700 |
| ndk | 116922 | 901734 |
