// Separate from clinical logging. A QR action never submits an event.
(() => {
  const origin = "https://timestamp-wear-live.dr-nick.workers.dev/api/";
  const tokenKey = "timestamp_live_qr_device";
  const button = $("airwayLive"), dialog = $("airwayDialog");
  const info = $("airwayInfo"), canvas = $("airwayCanvas");
  let controller, timer, guard, waiting;
  function cancelPending() {
    clearInterval(waiting);
    waiting=undefined;
    button.textContent="Airway QR";
  }
  function reset() {
    cancelPending();
    controller?.abort();
    clearTimeout(timer);
    clearInterval(guard);
    canvas.hidden = true;
    canvas.width = 0;
    info.textContent = "";
  }
  function close() {
    reset();
    if (dialog.open) dialog.close();
  }
  function draw({size, hex}) {
    if (!Number.isInteger(size) || size<21 || size>65 || typeof hex!=="string" ||
        hex.length!==Math.ceil(size*size/4) || !/^[0-9A-F]+$/.test(hex)) throw Error();
    canvas.width = canvas.height = (size+8)*10;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#fff";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle="#000";
    for(let i=0;i<size*size;i++) {
      if(parseInt(hex[i>>2],16) & (8>>(i%4))) ctx.fillRect((4+i%size)*10,(4+Math.floor(i/size))*10,10,10);
    }
    canvas.hidden=false;
  }
  async function open(autoId = null) {
    reset();
    controller=new AbortController();
    const {signal}=controller;
    const org=getOrganisation(), callsign=getUserName(), episode=getSessionId();
    const current=()=>!signal.aborted && !document.hidden && navigator.onLine &&
      org===getOrganisation() && callsign===getUserName() && episode===getSessionId() && !getPendingClear();
    if (!autoId) dialog.showModal();
    else if (!current() || !episode) return;
    if (!current()) {info.textContent="Check your connection and finish any pending Clear.";return;}
    if (org!=="Magpas" || !["Helimed66","Medic33","CC01"].includes(callsign)) {
      info.textContent="Select a Magpas team first (HM66, M33 or CC01).";return;
    }
    guard=setInterval(()=>{if(!current())close();},500);
    const team=callsignLabel(callsign);
    async function request(path,body,credential) {
      const headers={"Content-Type":"application/json"};
      if(credential) headers.Authorization="Bearer "+credential;
      const res=await fetch(origin+path,{method:"POST",headers,body:JSON.stringify(body),
        credentials:"omit",cache:"no-store",redirect:"error",signal});
      if(!res.ok) throw Object.assign(Error(),{status:res.status});
      return res.json();
    }
    try {
      let credential=localStorage.getItem(tokenKey);
      if(autoId && !credential) {reset();return;}
      if(!credential) {
        info.textContent="Requesting a pairing code…";
        timer=setTimeout(close,300000);
        const secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");
        const {code}=await request("device/pair/start",{secret});
        if(!current() || !/^\d{8}$/.test(code))throw Error();
        info.textContent="Pair this phone for "+team+" · "+code.slice(0,4)+" "+code.slice(4)+" · Ask the administrator to approve within five minutes. Keep this open.";
        while(current()) {
          await new Promise(resolve=>setTimeout(resolve,8000));
          if(!current())return;
          const result=await request("device/pair/poll",{secret});
          if(!current())return;
          if(result.status==="pending")continue;
          if(!/^[0-9a-f]{64}$/.test(result.credential))throw Error();
          credential=result.credential;
          localStorage.setItem(tokenKey,credential);
          break;
        }
        if(!current())return;
        clearTimeout(timer);
      }
      if(!episode){info.textContent="Paired. Sync an active episode to display its QR.";return;}
      info.textContent="Checking "+team+" and the active episode…";
      timer=setTimeout(close,autoId ? 10000 : 16000);
      const result=await request("sync/airway-qr",{org,callsign,episode},credential);
      if(!current() || result.episode!==episode)throw Error();
      if (autoId && (getCompletions().PHEA?.local_id!==autoId || dialog.open || $("modalBackdrop").style.display==="flex" || !$("phoneClearConfirm").hidden || document.activeElement?.matches("input,textarea,select"))) {reset();return;}
      draw(result.matrix);
      if(autoId) dialog.showModal();
      info.textContent=team+" · Closes in 15 seconds";
      clearTimeout(timer);
      timer=setTimeout(close,15000);
    } catch(error) {
      if(signal.aborted)return;
      reset();
      if(error.status===401)localStorage.removeItem(tokenKey);
      if(autoId)return;
      info.textContent=({401:"Device access ended. Reopen to pair.",403:"Check the team assigned to this device.",
        409:"Episode changed. Sync and try again.",422:"Sync PHEA or ETT before opening the QR.",
        429:"Too many requests. Retry in a minute."})[error.status] || "QR unavailable. Check your connection and reopen.";
    }
  }
  dialog.addEventListener("close",()=>{if(!dialog.open)reset();});
  $("airwayClose").addEventListener("click",close);
  window.addEventListener("pagehide",close);
  window.addEventListener("offline",close);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)close();});
  window.prepareAirwayQr = payload => {
    cancelPending();
    if (dialog.open || !navigator.onLine || document.hidden || payload.organisation!=="Magpas" ||
        !["Helimed66","Medic33","CC01"].includes(payload.user) || !payload.local_id ||
        !localStorage.getItem(tokenKey)) return;
    const deadline=Date.now()+15000;
    button.textContent="Airway QR · syncing…";
    waiting=setInterval(()=>{
      if (Date.now()>deadline || document.hidden || !navigator.onLine || getPendingClear() ||
          payload.session_id!==getSessionId() || payload.user!==getUserName() ||
          payload.organisation!==getOrganisation()) {cancelPending();return;}
      const event=getCompletions().PHEA;
      if(event?.sync_status!=="confirmed")return;
      cancelPending();
      if(event.local_id===payload.local_id) void open(payload.local_id);
    },250);
  };
  button.addEventListener("click",()=>open());
  button.hidden=getOrganisation()!=="Magpas";
})();
