import { NPool, NRelay1 } from '@nostrify/nostrify';
import { verifyEvent } from 'nostr-tools/pure';
import { signAndVerify } from './common.js';

export function openNostrify(urls, signer) {
  const pool = new NPool({
    open: url => new NRelay1(url, { backoff: false, idleTimeout: false }),
    reqRouter: filters => new Map(urls.map(url => [url, filters])),
    eventRouter: () => urls
  });
  return {
    subscribe(filters, handlers) {
      const controller = new AbortController();
      const { signal } = controller;
      async function read() {
        try {
          for await (const message of pool.req(filters, { signal })) {
            if (message[0] === 'EVENT') handlers.onEvent(message[2]);
            if (message[0] === 'EOSE') {
              handlers.onEose();
              return;
            }
          }
          if (!signal.aborted) handlers.onError(Error('Nostrify request ended before EOSE'));
        } catch (error) {
          if (!signal.aborted) handlers.onError(error);
        }
      }
      void read();
      return { close: () => controller.abort() };
    },
    async publish(template) {
      const event = await signAndVerify(template, signer, verifyEvent);
      // NPool.event resolves on any positive OK. Wait for every relay's promise.
      const signal = AbortSignal.timeout(15000);
      await Promise.all(urls.map(url => pool.relay(url).event(event, { signal })));
      return event.id;
    },
    close: () => pool.close()
  };
}
