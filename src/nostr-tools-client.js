import { signAndVerify } from './common.js';

export async function openNostrTools(urls, signer, Relay, verifyEvent) {
  const relays = urls.map(url => new Relay(url, { verifyEvent, enablePing: false, enableReconnect: false }));
  try {
    await Promise.all(relays.map(relay => relay.connect()));
  } catch (error) {
    relays.forEach(relay => relay.close());
    throw error;
  }
  return {
    subscribe(filters, handlers) {
      let pending = relays.length;
      const subs = relays.map(relay => relay.subscribe(filters, {
        onevent: handlers.onEvent,
        oneose() { if (--pending === 0) handlers.onEose(); },
        // The relay fixture deliberately sends invalid events.
        oninvalidevent() {},
        eoseTimeout: 20000
      }));
      return { close: () => subs.forEach(sub => sub.close()) };
    },
    async publish(template) {
      const event = await signAndVerify(template, signer, verifyEvent);
      const acks = await Promise.all(relays.map(relay => relay.publish(event)));
      if (acks.some(ack => ack !== 'stored')) throw Error('bad OK');
      return event.id;
    },
    close: () => relays.forEach(relay => relay.close())
  };
}
