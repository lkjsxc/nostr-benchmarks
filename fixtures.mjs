import { createHash } from 'node:crypto';
import { schnorr } from '@noble/curves/secp256k1.js';
import { getEventHash, verifyEvent } from 'nostr-tools/pure';

export const startTs = 1760000000;
export function buildCorpus() {
  let state = 0x5523b239;
  const keys = Array.from({ length: 48 }, (_, i) => createHash('sha256').update('nostr-benchmarks synthetic key '+i).digest());
  const weights = keys.map((_, i) => 1/(i+1)**1.15);
  const total = weights.reduce((a,b) => a+b);
  const pubkeys = keys.map(key => Buffer.from(schnorr.getPublicKey(key)).toString('hex'));
  function signed(i, ts, type) {
    state = (Math.imul(state, 1664525)+1013904223)>>>0;
    let v = state/2**32*total, rank=0;
    while (rank<47 && (v-=weights[rank])>=0) rank++;
    const event = { kind:1, created_at:ts, tags:[['t','benchmark']], content:'synthetic '+type+' '+i+' '+'.'.repeat(90+i%60), pubkey:pubkeys[rank] };
    event.id = getEventHash(event);
    event.sig = Buffer.from(schnorr.sign(Buffer.from(event.id,'hex'),keys[rank],new Uint8Array(32))).toString('hex');
    if (type==='bad-signature') event.sig = event.sig.slice(0,-1)+(parseInt(event.sig.at(-1),16)^1).toString(16);
    if (type==='bad-id') event.id = createHash('sha256').update('wrong id '+i).digest('hex');
    return event;
  }
  const valid=[], invalid=[];
  for(let i=0;i<2000;i++) {
    valid.push(signed(i,startTs+i,'valid'));
    if (i%20===0) {
      invalid.push(signed(i,startTs+i,'bad-signature'));
      invalid.push(signed(i,startTs+i,'bad-id'));
    }
  }
  for(const e of valid) if(!verifyEvent(structuredClone(e))) throw Error('fixture must be valid');
  for(const e of invalid) if(verifyEvent(structuredClone(e))) throw Error('fixture must be invalid');
  return {valid,invalid};
}
export function groupsFor(n) {
  const page = n===320?160:200, filters=[];
  for(let i=0;i<n;i+=page) {
    const count=Math.min(n-i,page);
    filters.push({kinds:[1],since:startTs+i,until:startTs+i+count-1,limit:count});
  }
  return [filters.slice(0,8),filters.slice(8)].filter(g=>g.length);
}
