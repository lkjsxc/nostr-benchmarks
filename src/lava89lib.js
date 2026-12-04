import { createClient } from 'lava89lib';
import { install } from './common.js';

install({
  async open(url, signer) {
    const client = createClient({ relays: [url], storage: 'memory', signer });
    await client.ready;
    return {
      subscribe(filters, handlers) {
        const sub = client.subscribe(filters, handlers);
        sub.ready.catch(handlers.onError);
        return sub;
      },
      async publish(template) {
        const result = await client.publish(template);
        if (result.relays.length !== 1 || !result.relays[0].ok || result.relays[0].message !== 'stored') throw Error('bad OK');
        return result.id;
      },
      close: () => client.close()
    };
  }
});
