import { getEventHash, verifier } from '@rx-nostr/crypto';
import { validateEvent } from 'nostr-tools/pure';

export async function verify(event) {
  // The crypto package checks the signature over the computed hash.
  return validateEvent(event) && getEventHash(event) === event.id && await verifier(event);
}
