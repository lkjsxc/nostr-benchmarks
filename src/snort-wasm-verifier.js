import { DefaultOptimizer, EventExt } from '@snort/system';
import init, { schnorr_verify_batch, schnorr_verify_event } from '@snort/system-wasm';
import wasmUrl from '@snort/system-wasm/pkg/system_wasm_bg.wasm?url';
import { validateEvent } from 'nostr-tools/pure';

export async function openSnortWasmOptimizer() {
  await init({ module_or_path: wasmUrl });
  function hasCanonicalId(event) {
    return validateEvent(event) && EventExt.createId(event) === event.id;
  }
  function schnorrVerify(event) {
    if (!hasCanonicalId(event)) return false;
    const { relays, ...payload } = event;
    return schnorr_verify_event(payload);
  }
  function batchVerify(events) {
    const pending = [];
    const verdicts = events.map(event => {
      if (!hasCanonicalId(event)) return false;
      const { relays, ...payload } = event;
      pending.push(payload);
      return true;
    });
    if (pending.length === 0) return verdicts;
    const verified = schnorr_verify_batch(pending);
    let index = 0;
    return verdicts.map(valid => valid && verified[index++] === 1);
  }
  return { ...DefaultOptimizer, schnorrVerify, batchVerify };
}
