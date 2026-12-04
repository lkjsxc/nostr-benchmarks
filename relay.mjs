import { WebSocketServer } from 'ws';
export async function relay(valid, invalid) {
  const server = new WebSocketServer({port:0,host:'127.0.0.1'});
  await new Promise((yes,no)=>{server.once('listening',yes);server.once('error',no);});
  const requests=[], publications=[], acknowledgements=[];
  server.on('connection',ws=>ws.on('message',raw=>{
    const frame=JSON.parse(raw.toString());
    if(frame[0]==='REQ'){
      const [,id,...filters]=frame;
      let good=0,bad=0;
      const sent=[];
      const send=e=>{ws.send(JSON.stringify(['EVENT',id,e]));sent.push(e.id);};
      for(const f of filters){
        if(f.limit===0) continue;
        const matches=e=>(!f.kinds||f.kinds.includes(e.kind))&&(f.since===undefined||e.created_at>=f.since)&&(f.until===undefined||e.created_at<=f.until);
        const rows=valid.filter(matches).slice(0,f.limit??200);
        const rejected=invalid.filter(matches);
        // Invalid frames precede the valid frames at the same timestamp; they
        // are extra malicious traffic, not part of the requested valid limit.
        const byTime=new Map();
        for(const e of rejected){const list=byTime.get(e.created_at)||[]; list.push(e); byTime.set(e.created_at,list);}
        for(const e of rows){for(const invalid of byTime.get(e.created_at)||[]){send(invalid);bad++;}send(e);good++;}
      }
      ws.send(JSON.stringify(['EOSE',id]));
      requests.push({good,bad,filters,sent,eose:true});
    }else if(frame[0]==='EVENT'){
      publications.push(frame[1]);
      const ack=['OK',frame[1].id,true,'stored'];
      ws.send(JSON.stringify(ack));
      acknowledgements.push(ack);
    }
  }));
  return {url:'ws://127.0.0.1:'+server.address().port+'/',requests,publications,acknowledgements,
    async close(){for(const ws of server.clients)ws.terminate();await new Promise(r=>server.close(r));}};
}
