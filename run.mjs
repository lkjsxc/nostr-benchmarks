import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cpus, platform, release, arch } from 'node:os';
import { gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { build, preview } from 'vite';
import { verifyEvent } from 'nostr-tools/pure';
import { buildCorpus, groupsFor, startTs } from './fixtures.mjs';
import { relay } from './relay.mjs';

const arms=['lava89lib','nostr-tools','ndk'];
const names={lava89lib:'lava89lib','nostr-tools':'nostr-tools',ndk:'@nostr-dev-kit/ndk'};
const rounds=Number(process.env.ROUNDS||7);
assert(Number.isInteger(rounds)&&rounds>0);
const out=resolve(process.env.RESULTS_DIR||'results/latest');
mkdirSync(out,{recursive:true});
const corpus=buildCorpus();
const digest=createHash('sha256').update(JSON.stringify(corpus)).digest('hex');
const servers={}, sizes={};
const versions={};
const file=join(out,'runs.jsonl');
writeFileSync(file,'');
const command=(cmd,args)=>execFileSync(cmd,args,{encoding:'utf8'}).trim();
const pkg=JSON.parse(readFileSync('package.json','utf8'));
function assets(dir){
  return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?assets(join(dir,e.name)):[join(dir,e.name)]).filter(f=>/\.(js|mjs|wasm|css)$/.test(f));
}
let browser;
try {
  for(const arm of arms){
    const name=names[arm], dep=pkg.dependencies[name];
    versions[arm]=JSON.parse(readFileSync(join('node_modules',name,'package.json'))).version;
    const dir=resolve('dist',arm);
    await build({logLevel:'warn',worker:{format:'es'},build:{outDir:dir,emptyOutDir:true,rollupOptions:{input:resolve(arm+'.html')}}});
    const files=assets(dir);
    const pack=dep.startsWith('file:')?statSync(dep.slice(5)).size:JSON.parse(command('npm',['pack',name+'@'+versions[arm],'--dry-run','--json']))[0].size;
    sizes[arm]={version:versions[arm],prerelease:dep.startsWith('file:'),npmTarballBytes:pack,browserGzipBytes:files.reduce((s,f)=>s+gzipSync(readFileSync(f)).length,0),assets:files.map(f=>({file:f.slice(dir.length+1),bytes:statSync(f).size,gzipBytes:gzipSync(readFileSync(f)).length}))};
    const p=await preview({logLevel:'warn',build:{outDir:dir},preview:{host:'127.0.0.1',port:0}});
    servers[arm]={p,url:'http://127.0.0.1:'+p.httpServer.address().port+'/'+arm+'.html'};
  }
  browser=await chromium.launch({headless:true});
  const env={date:new Date().toISOString(),node:process.version,npm:command('npm',['--version']),chromium:browser.version(),platform:platform(),kernel:release(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,rounds,versions,corpusSha256:digest,prerelease:sizes.lava89lib.prerelease,prereleaseArchiveSha256:sizes.lava89lib.prerelease?createHash('sha256').update(readFileSync(pkg.dependencies.lava89lib.slice(5))).digest('hex'):null};
  writeFileSync(join(out,'environment.json'),JSON.stringify(env,null,2)+'\n');
  writeFileSync(join(out,'sizes.json'),JSON.stringify(sizes,null,2)+'\n');
  const ops=[['startup',0],['receipt',1],['receipt',320],['receipt',2000],['publish',0],['verify',320],['verify',2000]];
  const records=[];
  for(let round=0;round<rounds;round++){
    for(const [operation,n] of ops){
      const active=operation==='verify'?arms.filter(a=>a!=='lava89lib'):arms;
      for(let j=0;j<active.length;j++){
        const arm=active[(round+j)%active.length];
        const valid=corpus.valid.slice(0,n);
        const invalid=corpus.invalid.filter(e=>e.created_at<startTs+n);
        const events=[...valid,...invalid].sort((a,b)=>a.created_at-b.created_at);
        const host=await relay(operation==='receipt'?valid:[],operation==='receipt'?invalid:[]);
        const ctx=await browser.newContext();
        try{
          const page=await ctx.newPage();
          const errors=[];
          page.on('pageerror',e=>errors.push(String(e)));
          // External network traffic is prohibited. Only loopback is allowed.
          await ctx.route(url => url.hostname !== '127.0.0.1', route => route.abort());
          await ctx.routeWebSocket(url => url.hostname !== '127.0.0.1', ws => ws.close());
          await page.goto(servers[arm].url);
          await page.waitForFunction(()=>typeof window.run==='function');
          const result=await page.evaluate(args=>window.run(args),{operation,url:host.url,groups:n?groupsFor(n):[],events:operation==='verify'?events:[]});
          if(operation==='receipt'){
            assert.deepEqual(new Set(result.ids),new Set(valid.map(e=>e.id)),arm+' accepted IDs');
            assert.equal(result.duplicates,0);
            assert.equal(result.eoses,groupsFor(n).length);
            assert.equal(host.requests.reduce((sum,r)=>sum+r.good,0),n);
            assert.equal(host.requests.reduce((sum,r)=>sum+r.bad,0),invalid.length);
            delete result.ids;
            result.valid=n; result.invalidRejected=invalid.length;
          }else if(operation==='publish'){
            assert.equal(host.publications.length,1);
            assert.equal(host.publications[0].id,result.id);
            assert(verifyEvent(host.publications[0]));
          }else if(operation==='verify'){
            const expected=events.map(e=>verifyEvent(structuredClone(e)));
            assert.deepEqual(result.verdicts,expected,arm+' verification verdicts');
            delete result.verdicts;
            result.valid=n;result.invalidRejected=invalid.length;
          }
          assert.deepEqual(errors,[]);
          const record={round,arm,operation,n,...result};
          records.push(record);
          appendFileSync(file,JSON.stringify(record)+'\n');
          console.log(JSON.stringify(record));
        }finally{await ctx.close();await host.close();}
      }
    }
  }
  const metrics=[['startup',0,'ready','Client readiness (ms)'],['receipt',1,'constructionToFirst','Construction to first valid event (ms)'],['receipt',1,'first','Subscribe to first valid event (ms)'],['receipt',320,'last','320 verified receipts (ms)'],['receipt',2000,'last','2,000 verified receipts (ms)'],['publish',0,'ms','Signed publish to OK (ms)'],['verify',320,'ms','352 mixed verdicts (ms)'],['verify',2000,'ms','2,200 mixed verdicts (ms)']];
  const stat=values=>{const sorted=values.sort((a,b)=>a-b),m=sorted.length>>1;return {median:sorted.length%2?sorted[m]:(sorted[m-1]+sorted[m])/2,min:sorted[0],max:sorted.at(-1)}};
  const summary=metrics.map(([op,n,key,metric])=>({suite:op==='verify'?'verification':'client',metric,...Object.fromEntries(arms.map(arm=>{const values=records.filter(r=>r.arm===arm&&r.operation===op&&r.n===n).map(r=>r[key]);return [arm,values.length?stat(values):null]}))}));
  writeFileSync(join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
  const cell=v=>v?[v.median,v.min,v.max].map(n=>n.toFixed(2)).join(' / '):'N/A';
  const title=env.prerelease?'lava89lib PRERELEASE':'lava89lib';
  let md='# Results\n\nMedian / min / max, milliseconds; lower is faster. See environment.json and runs.jsonl.\n';
  for(const suite of ['client','verification']){
    md+='\n## '+(suite==='client'?'Local relay client':'Verification only')+'\n\n| Operation | '+title+' | nostr-tools | NDK | Fastest measured |\n|---|---:|---:|---:|---|\n';
    for(const row of summary.filter(r=>r.suite===suite)){
      const best=arms.filter(a=>row[a]).sort((a,b)=>row[a].median-row[b].median)[0];
      md+='| '+row.metric+' | '+arms.map(a=>cell(row[a])).join(' | ')+' | '+best+' |\n';
    }
  }
  md+='\n## Package size\n\n| Package | Browser assets gzip (bytes) | npm tarball (bytes) |\n|---|---:|---:|\n';
  for(const a of arms)md+='| '+(a==='lava89lib'?title:a)+' | '+sizes[a].browserGzipBytes+' | '+sizes[a].npmTarballBytes+' |\n';
  writeFileSync(join(out,'README.md'),md);
}finally{
  if(browser)await browser.close();
  for(const {p} of Object.values(servers))await new Promise(r=>p.httpServer.close(r));
}
