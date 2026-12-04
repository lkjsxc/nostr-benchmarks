import { AbstractRelay } from 'nostr-tools/abstract-relay';
import { setNostrWasm, verifyEvent } from 'nostr-tools/wasm';
import { initNostrWasm } from 'nostr-wasm';
import { openNostrTools } from './nostr-tools-client.js';

export async function openNostrToolsWasmVerifier() {
  setNostrWasm(await initNostrWasm());
  return { verify: verifyEvent };
}

export async function openNostrToolsWasm(urls, signer) {
  await openNostrToolsWasmVerifier();
  return openNostrTools(urls, signer, AbstractRelay, verifyEvent);
}
