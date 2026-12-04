import { install } from './common.js';
import { openRxNostr } from './rx-nostr-client.js';
import { verify } from './rx-nostr-verifier.js';

install({ verify, asyncVerify: true, open: (url, signer) => openRxNostr([url], signer) });
