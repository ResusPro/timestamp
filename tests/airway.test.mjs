import {test} from "node:test";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import assert from "node:assert/strict";
const code=readFileSync(new URL("../airway-live.js",import.meta.url),"utf8");
function phone(){
  const nodes={},storage=new Map(),requests=[],pixels=[];
  function $(id){return nodes[id]??={addEventListener(k,f){this[k+"Handler"]=f;},
    showModal(){this.open=true;},close(){this.open=false;this.closeHandler();},
    getContext(){return {fillRect(...r){pixels.push(r);}};}};}
  const ctx={getCompletions:()=>ctx.done||{},$,document:$("doc"),window:$("window"),navigator:{onLine:true},
    crypto,AbortController,setTimeout(f,ms){if(ms===8000)queueMicrotask(f);},clearTimeout(){},
    setInterval(f){ctx.check=f;},clearInterval(){},getSessionId:()=>"job",getOrganisation:()=>"Magpas",
    getUserName:()=>"Helimed66",callsignLabel:()=>"HM66",getPendingClear:()=>null,
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    async fetch(url,options){
      requests.push({url,options});
      const data=url.endsWith("/start")?{code:"12345678"}:url.endsWith("/poll")?{credential:"a".repeat(64)}:
        {episode:ctx.episode||"job",matrix:{size:21,hex:"8"+"0".repeat(110)}};
      return {ok:true,json:async()=>data};
    }};
  $("phoneClearConfirm").hidden=true; $("modalBackdrop").style={};
  runInNewContext(code,ctx);
  return {ctx,nodes,storage,requests,pixels,open:nodes.airwayLive.clickHandler};
}
test("live phone pairs, displays the server matrix and discards it on Clear",async()=>{
  const p=phone();await p.open();
  assert.equal(p.requests.length,3);
  const {url,options}=p.requests[2];
  assert.equal(url,"https://timestamp-wear-live.dr-nick.workers.dev/api/sync/airway-qr");
  assert.equal(options.headers.Authorization,"Bearer "+"a".repeat(64));
  assert.deepEqual(JSON.parse(options.body),{org:"Magpas",callsign:"Helimed66",episode:"job"});
  assert.deepEqual(p.pixels,[[0,0,290,290],[40,40,10,10]]);
  assert.equal(p.storage.size,1);
  p.ctx.getPendingClear=()=>true;p.ctx.check();
  assert.equal(p.nodes.airwayCanvas.width,0);assert.equal(p.nodes.airwayDialog.open,false);
});
test("a stale episode or offline device cannot display a QR",async()=>{
  const p=phone();p.ctx.episode="different";await p.open();
  assert.equal(p.pixels.length,0);
  p.ctx.navigator.onLine=false;await p.open();assert.equal(p.requests.length,3);
});

test("local PHEA waits for its own confirmation, opens once and closes on session change",async()=>{
  const p=phone();
  p.storage.set("timestamp_live_qr_device","b".repeat(64));
  const payload={session_id:"job",user:"Helimed66",organisation:"Magpas",local_id:"local"};
  p.ctx.window.prepareAirwayQr(payload);
  p.ctx.check();
  assert.equal(p.requests.length,0);
  p.ctx.done={PHEA:{sync_status:"confirmed",local_id:"local"}};
  p.ctx.check();
  await new Promise(setImmediate);
  assert.equal(p.requests.length,1);
  assert.equal(p.nodes.airwayDialog.open,true);
  p.ctx.getSessionId=()=>"new";p.ctx.check();
  assert.equal(p.nodes.airwayDialog.open,false);
});
test("unpaired phones and a competing PHEA do not open QR or request pairing",()=>{
  const p=phone();
  const payload={session_id:"job",user:"Helimed66",organisation:"Magpas",local_id:"local"};
  p.ctx.window.prepareAirwayQr(payload);
  assert.equal(p.ctx.check,undefined);
  p.storage.set("timestamp_live_qr_device","b".repeat(64));
  p.ctx.window.prepareAirwayQr(payload);
  p.ctx.done={PHEA:{sync_status:"confirmed",local_id:"other"}};
  p.ctx.check();
  assert.equal(p.requests.length,0);
});
