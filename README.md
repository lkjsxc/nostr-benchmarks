# Nostr Benchmarks

Reproducible browser measurements of Nostr libraries using the same synthetic events and local relay. No public relay, real keys or production data are used.

## Run

Requirements: Linux x86-64 (the recorded environment), Node.js 24+, npm, and Chromium runtime libraries. On a fresh Linux installation, install the Playwright system dependencies with `npx playwright install-deps chromium` after installing dependencies. From a clean checkout:

```sh
npm run benchmark
```

This installs the locked dependencies, installs the pinned Playwright Chromium, builds the browser apps, and runs seven rounds. The results are written to `results/latest/`: environment, individual measurements, medians/minima/maxima with successful/attempted counts, asset sizes, and an automatically generated Markdown table. Use `ROUNDS=1 npm run benchmark` for a smoke test or `RESULTS_DIR=results/my-machine npm run benchmark` to preserve a separate run. Run on an otherwise idle host; CPU load, browser version, operating system and network conditions can change the numbers. Reproduction means the same fixtures, operations, assertions and output format, not identical wall-clock timings.

## Recorded results

The expanded lava89lib 0.1.0 run measures ten browser configurations. See the [controlled results](results/2026-12-04/expanded-npm-0.1.0/README.md), [raw controlled observations](results/2026-12-04/expanded-npm-0.1.0/runs.jsonl), [warm multi-relay results](results/2026-12-04/expanded-npm-0.1.0/scenario/README.md), and [raw scenario observations](results/2026-12-04/expanded-npm-0.1.0/scenario/runs.jsonl). The [controlled environment](results/2026-12-04/expanded-npm-0.1.0/environment.json) and [scenario environment](results/2026-12-04/expanded-npm-0.1.0/scenario/environment.json) record versions, corpus hashes and settings.

The first published-package run covered six configurations. Its [controlled results](results/2026-12-04/npm-0.1.0/README.md) and [warm results](results/2026-12-04/npm-0.1.0/scenario/README.md) are also available.

The earlier run used the original three libraries and a different lava89lib build. Its [controlled results](results/2026-12-04/README.md), [warm results](results/2026-12-04/scenario/README.md), and [forced-timeout check](results/2026-12-04/checks/README.md) remain available.

Compare the library timings within each recorded run. Each run measured all its libraries on the same shared host.

## What the recorded results show

- **Controlled bulk receipt.** lava89lib has the lowest completion median for both bulk workloads. It finishes 2,000 verified receipts in 425.3 ms (4,703 events/s). The next-lowest medians are 641.0 ms for nostr-tools with Wasm and 654.1 ms for Snort with Wasm. Those two observed ranges overlap.
- **Cold first event and publish.** Pure JavaScript nostr-tools has the lowest medians at 7.1 ms from construction to the first valid event and 3.7 ms from signed publish to OK. Nostrify records 8.9 and 4.7 ms. lava89lib takes 28.6 and 9.9 ms.
- **Standalone verification.** Snort with Wasm has the lowest median on both batches. On 2,200 mixed events it takes 384.6 ms, and nostr-tools with Wasm takes 420.9 ms. Their observed ranges overlap. lava89lib lacks a public standalone verifier.
- **Warm paced multi-relay.** lava89lib reaches the first event in 183.7 ms and the final event in 567.2 ms. The other nine arms have overlapping ranges, with first-event medians of 14.1–15.8 ms and final medians of 397.8–399.2 ms. Median steady receipt is about 466–467 unique events/s across all ten arms. The delayed relay dominates all-relay publish, with medians between 153.8 and 158.3 ms.
- All 434 controlled samples and 90 warm samples passed. Every warm sample accepted the same 180 distinct valid events, rejected all 12 distinct invalid IDs, and saw the same 163 repeated valid and 12 repeated invalid frames. The tables show the observed ranges and sample counts for each operation.

## Comparisons

All packages are pinned in the lockfile and installed from npm. The published lava89lib 0.1.0 includes a different Wasm binary from the earlier archive, so the published package has its own results.

The former rust-nostr browser SDK and its published successor, `@nostrdevkit/nostr-sdk-web`, are deprecated. The browser SDK is outside the measured set. [Nostr Dev Kit browser package on npm](https://www.npmjs.com/package/@nostrdevkit/nostr-sdk-web)

### A. Browser client / local relay

- **Client readiness:** construction to the library's public ready/connect completion. lava89lib initializes its Worker, Wasm and memory storage. nostr-tools, NDK, rx-nostr and Snort wait for a connection. The rx-nostr Worker and the Wasm verification arms also initialize their verifiers. Applesauce and Nostrify open their connections on demand in the first request, so their readiness rows are N/A. Construction-to-first includes that work.
- **First event:** construction and subscribe to first accepted event are both reported. A one-event subscription also receives two invalid frames first.
- **Bulk verified receipt:** elapsed from subscription invocation to last accepted event in a fresh memory client; 320 and 2,000 valid events plus 32 and 200 invalid frames respectively. All arms receive identical non-overlapping timestamp filters (160 or 200 per filter; at most eight filters per subscription). Completion requires every EOSE; exact accepted ID set, no duplicates, and actual relay frame IDs/counts are checked. Report the first, tenth, hundredth and final distinct accepted callback relative to subscription, plus total unique events divided by subscription-to-last time. These measurements include relay serialization, transport, parsing, validation and callback delivery, not just cryptography.
- **Signed publish to OK:** a zero-limit subscription completes first to establish transport; then the same event template is signed by the same local async NIP-07-shaped signer and validated before transmission. Timing ends at positive relay acknowledgement, excluding relay setup and independent post-timing signature/ID checks. This is acknowledgement, not durable persistence. No extension approval or user interaction is involved.

The relay emits deliberately invalid events (bit-flipped genuine Schnorr signatures and wrong canonical IDs) in addition to the requested valid limits. Synthetic valid events use deterministic content, timestamps, keys, and BIP-340 auxiliary randomness; 48 possible authors follow rank-weighted sampling. Fixed private keys are public test data, never suitable for real use.

- lava89lib uses its public client with memory storage. nostr-tools uses its direct Relay with default verification. The separate Wasm arm configures `nostr-tools/wasm` with `nostr-wasm` and passes that verifier to `AbstractRelay`, using the same local signer as the other arms. [nostr-tools Wasm integration](https://github.com/nbd-wtf/nostr-tools#using-it-with-nostr-wasm)
- NDK uses explicit relays, synchronous full validation (ratio 1), relay-only reads and no outbox or subscription grouping delay. The adapter compares the computed hash to the supplied ID on callbacks. Its signature API verifies against the computed hash.
- rx-nostr uses `createRxOneshotReq` with the official `@rx-nostr/crypto` verifier. The adapter validates structure and canonical ID equality along with the signature. The Worker arm performs those checks via the package's verification service, waits for Worker readiness, and fails if it would fall back to the page. Both arms use aggressive connection setup, with automatic reconnect and NIP-11 fetching disabled. [rx-nostr verifier documentation](https://penpenpng.github.io/rx-nostr/en/v3/verifier.html)
- Applesauce uses `RelayPool.req` to get events and explicit per-relay EOSEs. The adapter verifies each callback with nostr-tools `verifyEvent`, the same full verifier used by Applesauce's event helpers. The pool stays in memory and has no `EventStore` or persistent cache attached. [Applesauce relay API documentation](https://applesauce.build/migration/v6-v7.html#relay-requests-and-subscriptions)
- Nostrify uses `NPool.req` over `NRelay1` connections and their default full verification. The pool emits EOSE after all selected relays. Publish waits on each pooled connection's `event` promise for a positive OK from every relay. The pool's own `event` method can resolve after any relay accepts the event. [Nostrify relay API](https://nostrify.dev/relay/)
- Snort uses `NostrSystem` with signature checks enabled and its public pool and connection APIs. Both arms send the supplied filters through the connections and track per-relay EOSE and publish ACKs. The JavaScript arm uses Snort's `EventExt` verifier and rechecks a changed signature for a previously accepted ID. The Wasm arm uses the documented `@snort/system-wasm` optimizer interface and checks canonical ID equality before handing events to the Wasm verifier. Outbox routing, query grouping and sync are outside this comparison. [Snort system docs](https://docs.snort.social/packages_system) · [Snort Wasm verifier docs](https://docs.snort.social/packages/system-wasm)

### B. Verification only

Use fresh parsed events, already-loaded modules and a new browser context for each arm and sample. Timing covers the checks for the full Boolean verdict vector of 352 or 2,200 events (320/2,000 valid plus 32/200 invalid). NDK includes public event wrapping, structural validation, hash equality and signature verification. Both nostr-tools arms use their public `verifyEvent`. Both Snort arms use their receipt optimizer's batch verifier. Both rx-nostr arms use their receipt verifier and await the whole batch. Worker timing includes message transfer and excludes Worker startup. Wasm initialization is also outside this suite's timed interval. lava89lib has no public standalone verifier. Applesauce and Nostrify share the pure JavaScript nostr-tools verifier. Their standalone rows are N/A.

### C. Warm multi-relay timeline (paced browser workload)

Run the separate scenario from a clean checkout with:

```sh
npm run benchmark:scenario
```

Results are written to `results/latest/scenario/`. Set `SCENARIO_ROUNDS=1` for a smoke run or `SCENARIO_RESULTS_DIR` for a separate output directory. The recorded [nine-round scenario](results/2026-12-04/expanded-npm-0.1.0/scenario/README.md) reports median / observed minimum / observed maximum for each operation.

Each sample uses three local WebSocket relays. A 24-event seed subscription warms the client, all connections and repeat authors before measurement; its timestamp range is disjoint from the measured timeline. The latter contains 180 distinct valid kind-1 events and 12 distinct invalid events (six corrupted signatures, six incorrect IDs), with overlapping relay feeds and deterministic duplicates. There are 343 valid frame deliveries and 24 invalid frame deliveries across the three relays. Valid content mixes short notes (60%), notes with approximately 2 KiB of content (25%), and tag-heavy notes with 24 tags (15%). Fixed test keys and repeat authors are used throughout. One final valid event is available only from the slow relay.

Each relay responds to the same timeline filter with up to 12 events per batch. Initial response delays are 12 / 35 / 95 ms, inter-batch delays are 12 / 18 / 30 ms, and positive publish ACK delays are 8 / 25 / 150 ms, respectively. These are local timer-based scheduling targets, not measured WAN latencies. Seed responses are immediate. Every arm receives the same deterministic frames and timing policy; the runner checks actual frame IDs, all three EOSEs, the exact distinct accepted ID set, and one valid signed publication and exact positive ACK per relay. Both suites record accepted-set and wire-set hashes. Wire duplicates are counted at the local relay boundary by subtracting the number of distinct IDs from delivered frame count (separately for valid and invalid frames in this scenario): 163 repeated valid frames and 12 repeated invalid frames per successful scenario sample, irrespective of which library internally suppresses them. Callback duplicates are separately diagnostic, not compared as wire duplicates. lava89lib, NDK, rx-nostr, Applesauce, Nostrify and Snort use their public multi-relay APIs. Both nostr-tools arms use three direct relay connections. All use the same acceptance rules as suite A; a common caller-side set counts each accepted ID once. Library-native duplicate suppression and verification-result reuse are permitted (this is not a benchmark of independently verifying every repeated frame).

- **First useful event:** warm subscription invocation to the first distinct valid callback (not construction, cache painting, or a DOM-render metric).
- **10th and 100th accepted events:** time from subscription invocation to the corresponding distinct valid callback.
- **All unique timeline events:** warm subscription invocation to the final distinct valid callback. Completion also requires EOSE.
- **Steady receipt:** 179 inter-arrival intervals divided by first-to-last callback elapsed time, reported as unique events/second. This includes the relay pacing and slow-relay tail, so it is not maximum verification throughput.
- **Signed publish to all relay OKs:** after the timeline, sign the same template with the same local signer and publish to all three relays. Timing ends when all three positive acknowledgements have been received, including the delayed relay, rather than at the first ACK.

This is a synthetic warm reading/publishing model, not a production benchmark: no public relay, actual network RTT/TLS, relay database, retransmission, extension approval, persistent cache, or rendered UI is measured. Browser scheduling and host load affect realized delays. The controlled benchmark remains separate, with no pacing, and its bundle sizes do not include this scenario adapter.

### Size and timing

Browser asset size is the sum of independently gzip-compressed JS/CSS/Wasm assets emitted by Vite for each separate benchmark adapter, including the common signer and adapter overhead. npm tarball size is the compressed published package in bytes, excluding dependencies such as `@rx-nostr/crypto`. See `sizes.json` for asset-level byte counts.

One headless Chromium process, fresh context/page/client/relay per sample, seven controlled rounds and nine scenario rounds with rotated library order. Each attempt writes an explicit status (ok, failed or timeout); failed attempts retain error and available relay observations, are never retried or replaced, and cause a nonzero exit after the results are written. Tables show medians and observed ranges of successful samples with successful/attempted counts; no complete ranking is claimed for incomplete rows. The outer operation deadline defaults to 30 seconds (SAMPLE_TIMEOUT_MS); a subscription also has its own 15-second deadline. Imports and module evaluation before construction are excluded; the Worker/Wasm initialization during client startup is included. No OS cache flushing. The controlled suite has no artificial latency; only suite C applies pacing. Verification-only and end-to-end measurements are deliberately separate. Report lower elapsed time as faster only for the stated workload, not a universal library ranking. NDK's own extra client features and the differing setup contracts should be considered when interpreting the results.

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
