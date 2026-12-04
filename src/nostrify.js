import { install } from './common.js';
import { openNostrify } from './nostrify-client.js';

install({ open: (url, signer) => openNostrify([url], signer) });
