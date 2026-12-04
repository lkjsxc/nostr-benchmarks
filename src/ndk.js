import NDK, { NDKEvent, NDKSubscriptionCacheUsage } from '@nostr-dev-kit/ndk';
import { install } from './common.js';

function verify(raw) {
  const event = new NDKEvent(undefined, raw);
  return event.isValid && event.getEventHash() === event.id && event.verifySignature(false) === true;
}

install({
  verify,
  async open(url, signer) {
    const ndk = new NDK({
      explicitRelayUrls: [url], enableOutboxModel: false, autoConnectUserRelays: false,
      initialValidationRatio: 1, lowestValidationRatio: 1, validationRatioFn: () => 1
    });
    await ndk.connect();
    const relay = [...ndk.pool.relays.values()][0];
    if (!relay?.connected) throw Error('NDK did not connect');
    return {
      subscribe(filters, handlers) {
        const sub = ndk.subscribe(filters, {
          cacheUsage: NDKSubscriptionCacheUsage.ONLY_RELAY, groupable: false,
          skipVerification: false, skipValidation: false, closeOnEose: false
        }, false);
        sub.on('event', event => {
          // NDK verifies the signature over the canonical hash, but its public
          // verifySignature method does not also compare the supplied ID.
          if (event.getEventHash() === event.id) handlers.onEvent(event);
        });
        sub.on('eose', handlers.onEose);
        sub.start();
        return { close: () => sub.stop() };
      },
      async publish(template) {
        const raw = structuredClone(await signer.signEvent({ ...template, pubkey: await signer.getPublicKey() }));
        if (!verify(raw)) throw Error('invalid signer result');
        const event = new NDKEvent(ndk, raw);
        if (!await relay.publish(event)) throw Error('bad OK');
        return raw.id;
      },
      close: () => relay.disconnect()
    };
  }
});
