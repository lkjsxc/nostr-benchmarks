import { WebSocketServer, WebSocket } from 'ws';
import { seedStart, timelineStart } from './scenario-fixtures.mjs';

export async function scenarioRelay(seed, feed, shape) {
  const server = new WebSocketServer({port:0,host:'127.0.0.1'});
  await new Promise((yes,no)=>{server.once('listening',yes);server.once('error',no);});
  const requests=[], publications=[], timers=new Set();
  function later(fn,ms) {
    const timer=setTimeout(()=>{timers.delete(timer);fn();},ms);
    timers.add(timer);
  }
  server.on('connection',ws=>{
    const active=new Set();
    function send(frame) { if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(frame)); }
    ws.on('message',raw=>{
      const frame=JSON.parse(raw.toString());
      if(frame[0]==='REQ'){
        const [,id,...filters]=frame;
        const isSeed=filters.some(f=>f.since===seedStart);
        const isTimeline=filters.some(f=>f.since===timelineStart);
        const source=isSeed?seed:isTimeline?feed:[];
        const rows=source.filter(e=>filters.some(f=>(!f.kinds||f.kinds.includes(e.kind))&&(f.since===undefined||e.created_at>=f.since)&&(f.until===undefined||e.created_at<=f.until)&&f.limit!==0));
        const record={phase:isSeed?'seed':isTimeline?'timeline':'unexpected',sent:[],eose:false};
        requests.push(record);active.add(id);
        function emit(chunk) {
          if(!active.has(id)||ws.readyState!==WebSocket.OPEN)return;
          for(const e of chunk){send(['EVENT',id,e]);record.sent.push(e.id);}
        }
        function finish() {
          if(!active.has(id)||ws.readyState!==WebSocket.OPEN)return;
          send(['EOSE',id]);record.eose=true;
        }
        if(isSeed){emit(rows);finish();return;}
        const batches=Math.ceil(rows.length/shape.batchSize);
        for(let b=0;b<batches;b++){
          later(()=>{
            emit(rows.slice(b*shape.batchSize,(b+1)*shape.batchSize));
            if(b===batches-1)finish();
          },shape.initialMs+b*shape.batchMs);
        }
        if(!batches)later(finish,shape.initialMs);
      }else if(frame[0]==='CLOSE'){
        active.delete(frame[1]);
      }else if(frame[0]==='EVENT'){
        const record={event:frame[1],ack:null};
        publications.push(record);
        later(()=>{
          if(ws.readyState!==WebSocket.OPEN)return;
          record.ack=['OK',record.event.id,true,'stored'];send(record.ack);
        },shape.ackMs);
      }
    });
  });
  return {
    url:'ws://127.0.0.1:'+server.address().port+'/',requests,publications,
    async close(){for(const timer of timers)clearTimeout(timer);for(const ws of server.clients)ws.terminate();await new Promise(r=>server.close(r));}
  };
}
