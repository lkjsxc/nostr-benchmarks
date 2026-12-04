import { createVerificationServiceClient } from '@rx-nostr/crypto';

export function createWorkerVerifier() {
  const worker = new Worker(new URL('./rx-nostr-worker.js', import.meta.url), { type: 'module' });
  const service = createVerificationServiceClient({
    worker,
    fallback() { throw Error('rx-nostr verification Worker is unavailable'); }
  });
  const ready = new Promise((resolve, reject) => {
    // The service must handle the pong before we read its status.
    service.start();
    worker.addEventListener('message', () => {
      if (service.status === 'active') resolve();
      else reject(Error('rx-nostr verification Worker did not start'));
    }, { once: true });
    worker.addEventListener('error', () => reject(Error('rx-nostr verification Worker failed to load')), { once: true });
  });
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error('rx-nostr verification Worker startup timeout')), 10000);
  });
  return {
    ready: Promise.race([ready, deadline]).catch(error => {
      service.dispose();
      throw error;
    }).finally(() => clearTimeout(timer)),
    // The service copies tags into an array before delivering the event to the host.
    verify: async event => Array.isArray(event?.tags) && await service.verifier(event),
    asyncVerify: true,
    close: service.dispose
  };
}

export async function openWorkerVerifier() {
  const verifier = createWorkerVerifier();
  await verifier.ready;
  return verifier;
}
