import { install } from './common.js';
import { openNostrToolsWasm, openNostrToolsWasmVerifier } from './nostr-tools-wasm-client.js';

install({ openVerifier: openNostrToolsWasmVerifier, open: (url, signer) => openNostrToolsWasm([url], signer) });
