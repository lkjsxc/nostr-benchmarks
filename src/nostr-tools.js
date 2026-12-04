import { Relay } from 'nostr-tools/relay';
import { verifyEvent } from 'nostr-tools/pure';
import { install } from './common.js';
import { openNostrTools } from './nostr-tools-client.js';

install({
  verify: verifyEvent,
  open: (url, signer) => openNostrTools([url], signer, Relay, verifyEvent)
});
