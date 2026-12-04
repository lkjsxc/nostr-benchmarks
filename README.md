# Nostr Benchmarks

Reproducible browser measurements of Nostr libraries using the same synthetic events and local relay. No public relay, real keys or production data are used.

## Run

Requirements: Linux x86-64 (the recorded environment), Node.js 24+, npm, and Chromium runtime libraries. On a fresh Linux installation, install the Playwright system dependencies with `npx playwright install-deps chromium` after installing dependencies. From a clean checkout:

```sh
npm run benchmark
```

This installs the locked dependencies, installs the pinned Playwright Chromium, builds the browser apps, and runs seven rounds. The results are written to `results/latest/`: environment, individual measurements, medians/minima/maxima, asset sizes, and an automatically generated Markdown table. Use `ROUNDS=1 npm run benchmark` for a smoke test or `RESULTS_DIR=results/my-machine npm run benchmark` to preserve a separate run. Run on an otherwise idle host; CPU load, browser version, operating system and network conditions can change the numbers. Reproduction means the same fixtures, operations, assertions and output format, not identical wall-clock timings.

## Recorded results

See [the recorded run](results/2026-12-04/README.md) for the measurements and [its environment](results/2026-12-04/environment.json) for exact versions and corpus hash.

## Comparisons

All packages are pinned in the lockfile. lava89lib 0.1.0 is marked **PRERELEASE** while its npm release is unavailable. The checked-in archive is an unmodified packed library, not a source link or modified benchmark build; its SHA-256 is recorded in the environment. The archive retains its original license and notices. When 0.1.0 is available on npm, replace the file dependency with the exact public version, remove the vendored archive, and rerun the benchmark before removing that label.

### A. Browser client / local relay

- **Client readiness:** construction to the library's public ready/connect completion. lava89lib initializes its Worker, Wasm and memory storage; its ready promise does not imply an open socket. nostr-tools direct Relay and NDK wait for connection. This row is not equal connection state.
- **First event:** construction and subscribe to first accepted event are both reported. A one-event subscription also receives two invalid frames first.
- **Bulk verified receipt:** elapsed from subscription invocation to last accepted event in a fresh memory client; 320 and 2,000 valid events plus 32 and 200 invalid frames respectively. All arms receive identical non-overlapping timestamp filters (160 or 200 per filter; at most eight filters per subscription). Completion requires every EOSE; exact accepted ID set, no duplicates, and actual relay frame counts are checked. These measurements include relay serialization, transport, parsing, validation and callback delivery, not just cryptography.
- **Signed publish to OK:** a zero-limit subscription completes first to establish transport; then the same event template is signed by the same local async NIP-07-shaped signer and validated before transmission. Timing ends at positive relay acknowledgement, excluding relay setup and independent post-timing signature/ID checks. This is acknowledgement, not durable persistence. No extension approval or user interaction is involved.

The relay emits deliberately invalid events (bit-flipped genuine Schnorr signatures and wrong canonical IDs) in addition to the requested valid limits. Synthetic valid events use deterministic content, timestamps, keys, and BIP-340 auxiliary randomness; 48 possible authors follow rank-weighted sampling. Fixed private keys are public test data, never suitable for real use.

nostr-tools uses its public direct Relay with default event verification; NDK uses a single explicit relay, no outbox or cache adapter, synchronous full validation (ratio 1, no sampling), no subscription grouping delay, and checks canonical ID equality on the callback because its signature API verifies the signature over the computed hash rather than comparing the supplied ID. Its publish adapter verifies the signed event before sending. lava89lib uses its normal public client. No private or benchmark-only API is used. All three use memory-only storage where available; feature sets and readiness semantics still differ.

### B. Verification only

Fresh parsed events, already-loaded modules and a new browser context for each arm and sample. No relay, signing, JSON parsing, worker startup, or callback delivery is timed. Verify the canonical ID and Schnorr signature for every event and assert the full Boolean verdict vector. Batch sizes are 352 and 2,200 total events (320/2,000 valid plus 32/200 invalid). NDK's public event wrapper, structural validation, hash equality and signature verification are included. nostr-tools uses its public verifyEvent. lava89lib has no standalone public verification API at the measured version; N/A is not a loss or a win. A private Wasm probe would be a different API and is not measured here.

### Size and timing

Browser asset size is the sum of independently gzip-compressed JS/CSS/Wasm assets emitted by Vite for each separate benchmark adapter, including the common signer and adapter overhead, not the npm install size or library-only theoretical minimum. npm tarball size is the compressed published package (or prerelease archive) in bytes, excluding separately installed dependencies. See `sizes.json` for asset-level byte counts. A smaller bundle is not necessarily faster.

One headless Chromium process, fresh context/page/client/relay per sample, seven rounds with rotated library order within each operation. Imports and module evaluation before construction are excluded; the Worker/Wasm initialization during client startup is included. No OS cache flushing or artificial latency. Verification-only and end-to-end measurements are deliberately separate. Report lower elapsed time as faster only for the stated workload, not a universal library ranking. NDK's own extra client features and the differing setup contracts should be considered when interpreting the results.

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
