import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cpus, platform, release, arch } from 'node:os';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { build, preview } from 'vite';
import { verifyEvent,getEventHash,getPublicKey } from 'nostr-tools/pure';
import { sampleTimeoutMs,deadline,idSetHash,failure,stats,cell } from './measurement.mjs';
import { scenarioCorpus,seedStart,timelineStart } from './scenario-fixtures.mjs';
import { scenarioRelay } from './scenario-relay.mjs';

const arms=['lava89lib','nostr-tools','ndk'];
const names={lava89lib:'lava89lib','nostr-tools':'nostr-tools',ndk:'@nostr-dev-kit/ndk'};
const rounds=Number(process.env.SCENARIO_ROUNDS||9);
assert(Number.isInteger(rounds)&&rounds>0);
const out=resolve(process.env.SCENARIO_RESULTS_DIR||'results/latest/scenario');
mkdirSync(out,{recursive:true});
const corpus=scenarioCorpus();
const digest=createHash('sha256').update(JSON.stringify(corpus)).digest('hex');
const file=join(out,'runs.jsonl');
writeFileSync(file,'');
const pkg=JSON.parse(readFileSync('package.json','utf8'));
const prerelease=pkg.dependencies.lava89lib.startsWith('file:');
const versions=Object.fromEntries(arms.map(a=>[a,JSON.parse(readFileSync(join('node_modules',names[a],'package.json'))).version]));
const dist=resolve('dist','scenario');
await build({logLevel:'warn',worker:{format:'es'},build:{outDir:dist,emptyOutDir:true,rollupOptions:{input:resolve('scenario.html')}}});
const server=await preview({logLevel:'warn',build:{outDir:dist},preview:{host:'127.0.0.1',port:0}});
let browser;
try{
  browser=await chromium.launch({headless:true});
  const env={date:new Date().toISOString(),node:process.version,npm:execFileSync('npm',['--version'],{encoding:'utf8'}).trim(),chromium:browser.version(),platform:platform(),kernel:release(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,rounds,sampleTimeoutMs,versions,prerelease,corpusSha256:digest,prereleaseArchiveSha256:prerelease?createHash('sha256').update(readFileSync(pkg.dependencies.lava89lib.slice(5))).digest('hex'):null,shaping:corpus.shaping,seedCount:corpus.seed.length,uniqueTimeline:corpus.timeline.length,invalidUnique:corpus.invalid.length,framesByRelay:corpus.feeds.map(f=>f.length)};
  writeFileSync(join(out,'environment.json'),JSON.stringify(env,null,2)+'\n');
  const records=[];
  for(let round=0;round<rounds;round++)for(let j=0;j<arms.length;j++){
    const arm=arms[(round+j)%arms.length];
    const hosts=[];let ctx;
    const record={round,arm,status:'ok'};
    try{
      for(let i=0;i<corpus.feeds.length;i++)hosts.push(await scenarioRelay(corpus.seed,corpus.feeds[i],corpus.shaping[i]));
      ctx=await browser.newContext();
      const page=await ctx.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(String(e)));
      await ctx.route(url=>url.hostname!=='127.0.0.1',r=>r.abort());
      await ctx.routeWebSocket(url=>url.hostname!=='127.0.0.1',ws=>ws.close());
      await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/scenario.html',{timeout:sampleTimeoutMs});
      await page.waitForFunction(()=>typeof window.prepareScenario==='function',undefined,{timeout:sampleTimeoutMs});
      const seedFilter={kinds:[1],since:seedStart,until:seedStart+corpus.seed.length-1,limit:200};
      const warm=await deadline(page.evaluate(args=>window.prepareScenario(args),{arm,urls:hosts.map(h=>h.url),seedFilter,seedCount:corpus.seed.length}),'warmup');
      assert.deepEqual(new Set(warm.ids),new Set(corpus.seed.map(e=>e.id)),arm+' warmup IDs');
      for(const host of hosts){
        assert.equal(host.requests.length,1,arm+' warmup request count');
        assert.equal(host.requests[0].phase,'seed');
        assert.equal(host.requests[0].eose,true);
        assert.deepEqual(host.requests[0].sent,corpus.seed.map(e=>e.id));
      }
      const filter={kinds:[1],since:timelineStart,until:timelineStart+corpus.timeline.length-1,limit:200};
      const template={kind:1,created_at:timelineStart+1000,tags:[['t','scenario']],content:'Synthetic timeline post '+round};
      const result=await deadline(page.evaluate(args=>window.runScenario(args),{filter,count:corpus.timeline.length,template}),'scenario');
      assert.deepEqual(new Set(result.ids),new Set(corpus.timeline.map(e=>e.id)),arm+' timeline IDs');
      assert(result.last>=result.hundredth&&result.hundredth>=result.tenth&&result.tenth>=result.first&&result.first>=0);
      assert.equal(result.id,getEventHash({...template,pubkey:getPublicKey(new Uint8Array(32).fill(7))}));
      for(let i=0;i<hosts.length;i++){
        const host=hosts[i];
        assert.equal(host.requests.length,2,arm+' request count');
        assert.equal(host.requests[1].phase,'timeline');
        assert.equal(host.requests[1].eose,true,arm+' relay EOSE');
        assert.deepEqual(host.requests[1].sent,corpus.feeds[i].map(e=>e.id),arm+' relay frames');
        assert.equal(host.publications.length,1);
        assert.equal(host.publications[0].event.id,result.id);
        assert.deepEqual(host.publications[0].ack,['OK',result.id,true,'stored']);
        assert(verifyEvent(host.publications[0].event));
      }
      assert.deepEqual(errors,[]);
      const wire=hosts.flatMap(h=>h.requests[1].sent);
      const validIds=new Set(corpus.timeline.map(e=>e.id));
      const wireValid=wire.filter(id=>validIds.has(id));
      const wireInvalid=wire.filter(id=>!validIds.has(id));
      Object.assign(record,result,{valid:corpus.timeline.length,invalidUniqueRejected:corpus.invalid.length,
        acceptedIdSetSha256:idSetHash(result.ids),wireIdSetSha256:idSetHash(wire),
        wireValidFrames:wireValid.length,wireInvalidFrames:wireInvalid.length,
        wireDuplicateValidFrames:wireValid.length-new Set(wireValid).size,wireDuplicateInvalidFrames:wireInvalid.length-new Set(wireInvalid).size,
        framesByRelay:hosts.map(h=>h.requests[1].sent.length),acks:hosts.map(h=>h.publications[0].ack)});
      delete record.ids;
      await deadline(page.evaluate(()=>window.closeScenario()),'client close');
    }catch(error){Object.assign(record,failure(error),{relayObservations:hosts.map(h=>({requests:h.requests,acks:h.publications.map(p=>p.ack)}))});}
    finally{
      const cleanup=await Promise.allSettled([ctx?.close(),...hosts.map(h=>h.close())]);
      const errors=cleanup.filter(r=>r.status==='rejected').map(r=>String(r.reason));
      if(errors.length){record.cleanupErrors=errors;if(record.status==='ok')Object.assign(record,failure(Error(errors.join('; '))));}
    }
    records.push(record);appendFileSync(file,JSON.stringify(record)+'\n');console.log(JSON.stringify(record));
  }
  const metrics=[['first','First useful event (ms)'],['tenth','10th accepted event (ms)'],['hundredth','100th accepted event (ms)'],['last','All unique timeline events (ms)'],['receiptRate','Steady receipt (unique events/s)'],['publishMs','Signed publish to all relay OKs (ms)']];
  const summary=metrics.map(([key,metric])=>({metric,...Object.fromEntries(arms.map(a=>[a,stats(records.filter(r=>r.arm===a),key)]))}));
  writeFileSync(join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
  let md='# Warm multi-relay timeline\n\n'+rounds+' rounds per client; median / observed min / max (not p95), (successful / attempted). See environment.json and runs.jsonl.\n\n| Metric | lava89lib '+(prerelease?'PRERELEASE':'')+' | nostr-tools | NDK |\n|---|---:|---:|---:|\n';
  for(const row of summary)md+='| '+row.metric+' | '+arms.map(a=>cell(row[a])).join(' | ')+' |\n';
  const failures=records.filter(r=>r.status!=='ok');
  md+='\n## Sample outcomes\n\n'+(records.length-failures.length)+' / '+records.length+' successful. Failures/timeouts: '+failures.length+'. See runs.jsonl for errors and relay observations.\n';
  writeFileSync(join(out,'README.md'),md);
  if(failures.length)process.exitCode=1;
}finally{if(browser)await browser.close();await new Promise(r=>server.httpServer.close(r));}
