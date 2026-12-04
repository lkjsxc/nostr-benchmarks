import { openRxNostr } from './rx-nostr-client.js';
import { createWorkerVerifier } from './rx-nostr-worker-verifier.js';

export async function openRxNostrWorker(urls, signer) {
  const verifier = createWorkerVerifier();
  try {
    const client = await openRxNostr(urls, signer, verifier);
    return {
      ...client,
      close() {
        try { client.close(); }
        finally { verifier.close(); }
      }
    };
  } catch (error) {
    verifier.close();
    throw error;
  }
}
