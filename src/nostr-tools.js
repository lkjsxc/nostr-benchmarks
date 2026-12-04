import { Relay } from 'nostr-tools/relay';
import { verifyEvent } from 'nostr-tools/pure';
import { install } from './common.js';

install({
  verify: verifyEvent,
  async open(url, signer) {
    const relay = new Relay(url, { enablePing: false, enableReconnect: false });
    await relay.connect();
    return {
      subscribe(filters, handlers) {
        return relay.subscribe(filters, {
          onevent: handlers.onEvent, oneose: handlers.onEose,
          // Bad signatures are expected in the synthetic corpus.
          oninvalidevent() {}, eoseTimeout: 20000
        });
      },
      async publish(template) {
        const signed = structuredClone(await signer.signEvent({ ...template, pubkey: await signer.getPublicKey() }));
        if (!verifyEvent(signed)) throw Error('invalid signer result');
        if (await relay.publish(signed) !== 'stored') throw Error('bad OK');
        return signed.id;
      },
      close: () => relay.close()
    };
  }
});
