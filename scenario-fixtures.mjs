import { createHash } from 'node:crypto';
import { schnorr } from '@noble/curves/secp256k1.js';
import { getEventHash, verifyEvent } from 'nostr-tools/pure';

export const seedStart = 1760010000;
export const timelineStart = seedStart + 1000;
export const shaping = [
  { initialMs: 12, batchMs: 12, ackMs: 8, batchSize: 12 },
  { initialMs: 35, batchMs: 18, ackMs: 25, batchSize: 12 },
  { initialMs: 95, batchMs: 30, ackMs: 150, batchSize: 12 }
];

export function scenarioCorpus() {
  const keys = Array.from({length:16}, (_, i) => createHash('sha256').update('scenario key '+i).digest());
  const pubkeys = keys.map(k => Buffer.from(schnorr.getPublicKey(k)).toString('hex'));
  function signed(i, ts, variant='valid') {
    // Most notes are from a small recurring set of authors.
    const author = i % 4 === 0 ? (i*7+3)%16 : i%5;
    const long = i%20 >= 12 && i%20 < 17;
    const tagHeavy = i%20 >= 17;
    const tags = tagHeavy ? Array.from({length:24}, (_, j) => ['t','topic-'+j+'-'+i]) : [['t','timeline']];
    const content = 'Synthetic '+variant+' '+i+' '+'.'.repeat(long?2048:tagHeavy?220:80+i%61);
    const e = {kind:1,created_at:ts,tags,content,pubkey:pubkeys[author]};
    e.id = getEventHash(e);
    e.sig = Buffer.from(schnorr.sign(Buffer.from(e.id,'hex'),keys[author],new Uint8Array(32))).toString('hex');
    if(variant==='bad-signature') e.sig=e.sig.slice(0,-1)+(parseInt(e.sig.at(-1),16)^1).toString(16);
    if(variant==='bad-id') e.id=createHash('sha256').update('scenario wrong id '+i).digest('hex');
    return e;
  }
  const seed = Array.from({length:24},(_,i)=>signed(i,seedStart+i));
  const timeline = Array.from({length:180},(_,i)=>signed(i+24,timelineStart+i));
  const invalid = Array.from({length:12},(_,i)=>signed(i+300,timelineStart+i*5,i%2?'bad-signature':'bad-id'));
  for(const e of [...seed,...timeline]) if(!verifyEvent(structuredClone(e))) throw Error('invalid valid fixture');
  for(const e of invalid) if(verifyEvent(structuredClone(e))) throw Error('valid invalid fixture');
  const feeds = shaping.map(()=>[]);
  timeline.forEach((e,i)=>{
    const relays = i===179 ? [2] : i%5===0 ? [i%3] : i%7===0 ? [0,1,2] : [i%3,(i+1)%3];
    for(const r of relays) feeds[r].push(e);
  });
  invalid.forEach((e,i)=>{feeds[i%3].push(e);feeds[(i+1)%3].push(e);});
  for(const feed of feeds) feed.sort((a,b)=>a.created_at-b.created_at || a.id.localeCompare(b.id));
  return {seed,timeline,invalid,feeds,shaping};
}
