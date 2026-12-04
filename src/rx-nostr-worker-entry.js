import { install } from './common.js';
import { openRxNostrWorker } from './rx-nostr-worker-client.js';
import { openWorkerVerifier } from './rx-nostr-worker-verifier.js';

install({ openVerifier: openWorkerVerifier, open: (url, signer) => openRxNostrWorker([url], signer) });
