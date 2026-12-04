import { createRxNostr, createRxOneshotReq, noopSigner } from 'rx-nostr';
import { filter, firstValueFrom, lastValueFrom, timeout, toArray } from 'rxjs';
import { signAndVerify } from './common.js';
import { verify } from './rx-nostr-verifier.js';

export async function openRxNostr(urls, signer, verifier = { verify }) {
  const rx = createRxNostr({
    verifier: verifier.verify,
    signer: noopSigner(),
    connectionStrategy: 'aggressive',
    retry: { strategy: 'off' },
    skipFetchNip11: true
  });
  try {
    const connected = firstValueFrom(rx.createConnectionStateObservable().pipe(
      filter(() => urls.every(url => rx.getRelayStatus(url)?.connection === 'connected')),
      timeout(15000)
    ));
    rx.setDefaultRelays(urls);
    await Promise.all([connected, verifier.ready]);
  } catch (error) {
    rx.dispose();
    throw error;
  }
  const expectedRelays = new Set(urls.map(url => new URL(url).href));
  return {
    subscribe(filters, handlers) {
      const errors = rx.createAllErrorObservable().subscribe(({ reason }) => handlers.onError(reason));
      const sub = rx.use(createRxOneshotReq({ filters })).subscribe({
        next: ({ event }) => handlers.onEvent(event),
        complete: handlers.onEose,
        error: handlers.onError
      });
      return { close() { sub.unsubscribe(); errors.unsubscribe(); } };
    },
    async publish(template) {
      const event = await signAndVerify(template, signer, verifier.verify);
      const acks = await lastValueFrom(rx.send(event, { completeOn: 'all-ok', errorOnTimeout: true }).pipe(toArray()));
      const received = new Set(acks.map(ack => new URL(ack.from).href));
      if (acks.length !== urls.length || !expectedRelays.isSubsetOf(received) ||
          acks.some(ack => !ack.ok || ack.eventId !== event.id || ack.notice !== 'stored')) throw Error('bad OK');
      return event.id;
    },
    close: () => rx.dispose()
  };
}
