import { signer } from './common.js';
import { verifyEvent } from 'nostr-tools/pure';

let client;
const adapters = {
  lava89lib: async urls=>{
    const { createClient }=await import('lava89lib');
    const c=createClient({relays:urls,storage:'memory',signer});
    await c.ready;
    return {
      subscribe(filter,h){const s=c.subscribe(filter,h);s.ready.catch(h.onError);return s;},
      async publish(template){
        const r=await c.publish(template);
        if(r.relays.length!==urls.length||r.relays.some(x=>!x.ok||x.message!=='stored'))throw Error('bad OK');
        return r.id;
      },
      close:()=>c.close()
    };
  },
  'nostr-tools': async urls=>{
    const {Relay}=await import('nostr-tools/relay');
    const relays=urls.map(url=>new Relay(url,{enablePing:false,enableReconnect:false}));
    await Promise.all(relays.map(r=>r.connect()));
    return {
      subscribe(filter,h){
        let eose=0;
        const subs=relays.map(r=>r.subscribe([filter],{
          onevent:h.onEvent,oneose:()=>{if(++eose===relays.length)h.onEose();},
          oninvalidevent(){},eoseTimeout:15000
        }));
        return {close:()=>subs.forEach(s=>s.close())};
      },
      async publish(template){
        const event=structuredClone(await signer.signEvent({...template,pubkey:await signer.getPublicKey()}));
        if(!verifyEvent(event))throw Error('bad signed event');
        const acks=await Promise.all(relays.map(r=>r.publish(event)));
        if(acks.some(x=>x!=='stored'))throw Error('bad OK');
        return event.id;
      },
      close:()=>relays.forEach(r=>r.close())
    };
  },
  'rx-nostr': async urls => (await import('./rx-nostr-client.js')).openRxNostr(urls, signer),
  'rx-nostr-worker': async urls => (await import('./rx-nostr-worker-client.js')).openRxNostrWorker(urls, signer),
  applesauce: async urls => (await import('./applesauce-client.js')).openApplesauce(urls, signer),
  ndk: async urls=>{
    const {default:NDK,NDKEvent,NDKSubscriptionCacheUsage}=await import('@nostr-dev-kit/ndk');
    const ndk=new NDK({explicitRelayUrls:urls,enableOutboxModel:false,autoConnectUserRelays:false,
      initialValidationRatio:1,lowestValidationRatio:1,validationRatioFn:()=>1});
    await ndk.connect();
    const relays=[...ndk.pool.relays.values()];
    if(relays.length!==urls.length||relays.some(r=>!r.connected))throw Error('NDK did not connect all relays');
    return {
      subscribe(filter,h){
        const sub=ndk.subscribe([filter],{cacheUsage:NDKSubscriptionCacheUsage.ONLY_RELAY,groupable:false,
          skipVerification:false,skipValidation:false,closeOnEose:false},false);
        sub.on('event',e=>{if(e.getEventHash()===e.id)h.onEvent(e);});
        sub.on('eose',h.onEose);sub.start();
        return {close:()=>sub.stop()};
      },
      async publish(template){
        const raw=structuredClone(await signer.signEvent({...template,pubkey:await signer.getPublicKey()}));
        const checked=new NDKEvent(undefined,raw);
        if(!checked.isValid||checked.getEventHash()!==checked.id||checked.verifySignature(false)!==true)throw Error('bad signed event');
        const event=new NDKEvent(ndk,raw);
        const acks=await Promise.all(relays.map(r=>r.publish(event)));
        if(acks.some(x=>!x))throw Error('bad OK');
        return raw.id;
      },
      close:()=>relays.forEach(r=>r.disconnect())
    };
  }
};

async function read(filter,expected) {
  const begin=performance.now(), seen=new Set();
  let first=null,tenth=null,hundredth=null,last=null,callbackDuplicates=0,eose=false,sub,timer;
  try {
    return await new Promise((resolve,reject)=>{
      function complete(){
        if(eose&&seen.size>=expected)resolve({first,tenth,hundredth,last,callbackDuplicates,ids:[...seen]});
      }
      timer=setTimeout(()=>reject(Error('timeout: '+seen.size+'/'+expected+' eose='+eose)),15000);
      sub=client.subscribe(filter,{
        onEvent(e){
          if(seen.has(e.id)){callbackDuplicates++;return;}
          const now=performance.now()-begin;
          first??=now;last=now;seen.add(e.id);
          if(seen.size===10)tenth=now;
          if(seen.size===100)hundredth=now;
          complete();
        },
        onEose(){eose=true;complete();},
        onError:reject
      });
    });
  }finally{clearTimeout(timer);sub?.close();}
}
window.prepareScenario=async({arm,urls,seedFilter,seedCount})=>{
  client=await adapters[arm](urls);
  return await read(seedFilter,seedCount);
};
window.runScenario=async({filter,count,template})=>{
  const result=await read(filter,count);
  const begin=performance.now();
  const id=await client.publish(template);
  return {...result,receiptRate:(count-1)*1000/(result.last-result.first),publishMs:performance.now()-begin,id};
};
window.closeScenario=async()=>{await client?.close();};
