import { startVerificationServiceHost } from '@rx-nostr/crypto';
import { verify } from './rx-nostr-verifier.js';

startVerificationServiceHost(verify);
