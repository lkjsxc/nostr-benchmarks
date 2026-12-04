import { RelayPool } from 'applesauce-relay';
import { verifyEvent } from 'nostr-tools/pure';
import { signAndVerify } from './common.js';

export function openApplesauce(urls, signer) {
  const pool = new RelayPool();
  const relays = new Set(urls.map(url => pool.relay(url).url));
  return {
    subscribe(filters, handlers) {
      const pendingEoses = new Set(relays);
      const sub = pool.req(urls, filters).subscribe({
        next(message) {
          if (message.type === 'EVENT' && verifyEvent(message.event)) handlers.onEvent(message.event);
          if (message.type === 'EOSE' && pendingEoses.delete(message.from) && pendingEoses.size === 0) handlers.onEose();
          if (message.type === 'CLOSED') handlers.onError(Error(message.reason));
          if (message.type === 'ERROR') handlers.onError(message.error);
        },
        error: handlers.onError
      });
      return { close: () => sub.unsubscribe() };
    },
    async publish(template) {
      const event = await signAndVerify(template, signer, verifyEvent);
      const acks = await pool.publish(urls, event, { retries: false, reconnect: false });
      const received = new Set(acks.map(ack => ack.from));
      if (acks.length !== urls.length || !relays.isSubsetOf(received) ||
          acks.some(ack => !ack.ok || ack.message !== 'stored')) throw Error('bad OK');
      return event.id;
    },
    close: () => pool.close()
  };
}
