import { openApplesauce } from './applesauce-client.js';
import { install } from './common.js';

install({ open: (url, signer) => openApplesauce([url], signer) });
