import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cpus, platform, release, arch } from 'node:os';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { build, preview } from 'vite';
import { verifyEvent } from 'nostr-tools/pure';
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
  const env={date:new Date().toISOString(),node:process.version,npm:execFileSync('npm',['--version'],{encoding:'utf8'}).trim(),chromium:browser.version(),platform:platform(),kernel:release(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,rounds,versions,prerelease,corpusSha256:digest,prereleaseArchiveSha256:prerelease?createHash('sha256').update(readFileSync(pkg.dependencies.lava89lib.slice(5))).digest('hex'):null,shaping:corpus.shaping,seedCount:corpus.seed.length,uniqueTimeline:corpus.timeline.length,invalidUnique:corpus.invalid.length,framesByRelay:corpus.feeds.map(f=>f.length)};
  writeFileSync(join(out,'environment.json'),JSON.stringify(env,null,2)+'\n');
  const records=[];
  for(let round=0;round<rounds;round++)for(let j=0;j<arms.length;j++){
    const arm=arms[(round+j)%arms.length];
    const hosts=await Promise.all(corpus.feeds.map((feed,i)=>scenarioRelay(corpus.seed,feed,corpus.shaping[i])));
    const ctx=await browser.newContext();
    try{
      const page=await ctx.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(String(e)));
      await ctx.route(url=>url.hostname!=='127.0.0.1',r=>r.abort());
      await ctx.routeWebSocket(url=>url.hostname!=='127.0.0.1',ws=>ws.close());
      await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/scenario.html');
      await page.waitForFunction(()=>typeof window.prepareScenario==='function');
      const seedFilter={kinds:[1],since:seedStart,until:seedStart+corpus.seed.length-1,limit:200};
      const warm=await page.evaluate(args=>window.prepareScenario(args),{arm,urls:hosts.map(h=>h.url),seedFilter,seedCount:corpus.seed.length});
      assert.deepEqual(new Set(warm.ids),new Set(corpus.seed.map(e=>e.id)),arm+' warmup IDs');
      for(const host of hosts){
        assert.equal(host.requests.length,1,arm+' warmup request count');
        assert.equal(host.requests[0].phase,'seed');
        assert.equal(host.requests[0].eose,true);
        assert.deepEqual(host.requests[0].sent,corpus.seed.map(e=>e.id));
      }
      const filter={kinds:[1],since:timelineStart,until:timelineStart+corpus.timeline.length-1,limit:200};
      const template={kind:1,created_at:timelineStart+1000,tags:[['t','scenario']],content:'Synthetic timeline post '+round};
      const result=await page.evaluate(args=>window.runScenario(args),{filter,count:corpus.timeline.length,template});
      assert.deepEqual(new Set(result.ids),new Set(corpus.timeline.map(e=>e.id)),arm+' timeline IDs');
      assert(result.last>result.first&&result.first>=0);
      for(let i=0;i<hosts.length;i++){
        const host=hosts[i];
        assert.equal(host.requests.length,2,arm+' request count');
        assert.equal(host.requests[1].phase,'timeline');
        assert.equal(host.requests[1].eose,true,arm+' relay EOSE');
        assert.deepEqual(host.requests[1].sent,corpus.feeds[i].map(e=>e.id),arm+' relay frames');
        assert.equal(host.publications.length,1);
        assert.equal(host.publications[0].event.id,result.id);
        assert.equal(host.publications[0].ack,true);
        assert(verifyEvent(host.publications[0].event));
      }
      assert.deepEqual(errors,[]);
      delete result.ids;
      const record={round,arm,...result,valid:corpus.timeline.length,invalidUniqueRejected:corpus.invalid.length,framesByRelay:env.framesByRelay};
      records.push(record);appendFileSync(file,JSON.stringify(record)+'\n');console.log(JSON.stringify(record));
      await page.evaluate(()=>window.closeScenario());
    }finally{await ctx.close();await Promise.all(hosts.map(h=>h.close()));}
  }
  const metrics=[['first','First useful event (ms)'],['last','All unique timeline events (ms)'],['receiptRate','Steady receipt (unique events/s)'],['publishMs','Signed publish to all relay OKs (ms)']];
  const stat=values=>{const a=values.sort((a,b)=>a-b),m=a.length>>1;return {median:a.length%2?a[m]:(a[m-1]+a[m])/2,min:a[0],max:a.at(-1)}};
  const summary=metrics.map(([key,metric])=>({metric,...Object.fromEntries(arms.map(a=>[a,stat(records.filter(r=>r.arm===a).map(r=>r[key]))]))}));
  writeFileSync(join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
  const cell=v=>[v.median,v.min,v.max].map(x=>x.toFixed(2)).join(' / ');
  let md='# Warm multi-relay timeline\n\n'+rounds+' rounds per client; median / observed min / max (not p95). See environment.json and runs.jsonl.\n\n| Metric | lava89lib '+(prerelease?'PRERELEASE':'')+' | nostr-tools | NDK |\n|---|---:|---:|---:|\n';
  for(const row of summary)md+='| '+row.metric+' | '+arms.map(a=>cell(row[a])).join(' | ')+' |\n';
  writeFileSync(join(out,'README.md'),md);
}finally{if(browser)await browser.close();await new Promise(r=>server.httpServer.close(r));}
