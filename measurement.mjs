import {createHash} from 'node:crypto';

export const sampleTimeoutMs=Number(process.env.SAMPLE_TIMEOUT_MS||30000);
if(!Number.isInteger(sampleTimeoutMs)||sampleTimeoutMs<=0)throw Error('SAMPLE_TIMEOUT_MS must be a positive integer');

export async function deadline(promise,label) {
  let timer;
  try{
    return await Promise.race([promise,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error(label+' timeout after '+sampleTimeoutMs+' ms')),sampleTimeoutMs);
    })]);
  }finally{clearTimeout(timer);}
}

export const idSetHash=ids=>createHash('sha256').update(JSON.stringify([...new Set(ids)].sort())).digest('hex');

export function failure(error) {
  const message=error instanceof Error?error.message:String(error);
  return {status:/timeout/i.test(message)?'timeout':'failed',error:message};
}

export function stats(samples,key) {
  if(!samples.length)return null;
  const values=samples.filter(r=>r.status==='ok').map(r=>r[key]).sort((a,b)=>a-b);
  const m=values.length>>1;
  if(values.some(v=>!Number.isFinite(v)))throw Error('missing metric '+key);
  return {ok:values.length,total:samples.length,median:values.length?(values.length%2?values[m]:(values[m-1]+values[m])/2):null,min:values[0]??null,max:values.at(-1)??null};
}

export const cell=v=>!v?'N/A':(v.ok?[v.median,v.min,v.max].map(x=>x.toFixed(2)).join(' / '):'FAILED')+' ('+v.ok+'/'+v.total+')';
