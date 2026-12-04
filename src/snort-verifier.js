import { DefaultOptimizer, EventExt } from '@snort/system';
import { validateEvent, verifyEvent } from 'nostr-tools/pure';

export function snortOptimizer() {
  const signatures = new Map();
  function schnorrVerify(event) {
    if (!validateEvent(event)) return false;
    // Snort remembers verified IDs. A different signature for an already seen
    // ID still needs a signature check, even when the payload hashes correctly.
    if (EventExt.isVerified(event) && signatures.get(event.id) !== event.sig) return verifyEvent(structuredClone(event));
    if (!EventExt.verify(event)) return false;
    signatures.set(event.id, event.sig);
    return true;
  }
  return { ...DefaultOptimizer, schnorrVerify, batchVerify: events => events.map(schnorrVerify) };
}
