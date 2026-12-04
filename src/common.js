import { finalizeEvent, getPublicKey } from 'nostr-tools/pure';

const key = new Uint8Array(32).fill(7);
const pubkey = getPublicKey(key);
export const signer = {
  async getPublicKey() { return pubkey; },
  async signEvent(event) { return finalizeEvent(event, key); }
};

export async function signAndVerify(template, signer, verify) {
  const event = structuredClone(await signer.signEvent({ ...template, pubkey: await signer.getPublicKey() }));
  if (!await verify(event)) throw Error('invalid signer result');
  return event;
}

export function install(adapter) {
  window.run = async ({ operation, url, groups, events }) => {
    if (operation === 'verify') {
      const rows = JSON.parse(JSON.stringify(events));
      const verifier = adapter.openVerifier ? await adapter.openVerifier() : adapter;
      try {
        const start = performance.now();
        const results = verifier.verifyBatch ? verifier.verifyBatch(rows) : rows.map(verifier.verify);
        const verdicts = verifier.asyncVerify ? await Promise.all(results) : results;
        return { ms: performance.now() - start, verdicts };
      } finally {
        if (adapter.openVerifier) verifier.close?.();
      }
    }
    const start = performance.now();
    const client = await adapter.open(url, signer);
    const ready = performance.now() - start;
    async function read(filters) {
      const begin = performance.now();
      const ids = [], seen = new Set(), subs = [];
      let first = null, tenth = null, hundredth = null, last = null, eoses = 0, duplicates = 0;
      try {
        return await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(Error('timeout at '+ids.length+' events; EOSE '+eoses)), 15000);
          const fail = e => { clearTimeout(timeout); reject(e); };
          for (const group of filters) {
            subs.push(client.subscribe(group, {
              onEvent(event) {
                if (seen.has(event.id)) { duplicates++; return; }
                const elapsed = performance.now() - begin;
                first ??= elapsed;
                last = elapsed;
                ids.push(event.id);
                if (ids.length === 10) tenth = elapsed;
                if (ids.length === 100) hundredth = elapsed;
                seen.add(event.id);
              },
              onEose() {
                if (++eoses === filters.length) {
                  const eose = performance.now() - begin;
                  clearTimeout(timeout);
                  resolve({ first, tenth, hundredth, last, eose, ids, duplicates, eoses });
                }
              },
              onError: fail
            }));
          }
        });
      } finally { for (const sub of subs) sub.close(); }
    }
    try {
      if (operation === 'startup') return { ready };
      if (operation === 'receipt') {
        const result = await read(groups);
        return { ready, ...result, constructionToFirst: ready + result.first, receiptRate: result.ids.length * 1000 / Math.max(result.last, 0.001) };
      }
      if (operation === 'publish') {
        await read([[{ kinds: [1], limit: 0 }]]);
        const template = { kind: 1, created_at: 1760003000, tags: [['t','bench']], content: 'synthetic publish' };
        const begin = performance.now();
        const id = await client.publish(template);
        return { ms: performance.now() - begin, id };
      }
      throw Error('unknown operation');
    } finally { await client.close(); }
  };
}
