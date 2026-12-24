(() => {
  const panel=$("watchSetup"), form=$("linkWatch"), list=$("linkedWatches"), status=$("watchStatus");
  let busy=false, team;
  async function request(action,data={},scope="me") {
    const key=localStorage.getItem("timestamp_live_qr_device");
    if (!key) throw Error("Activate this phone before linking a watch.");
    const response=await fetch("https://timestamp-wear-live.dr-nick.workers.dev/api/"+scope+"/"+action,{
      method:"POST",signal:AbortSignal.timeout(12000),cache:"no-store",credentials:"omit",redirect:"error",
      headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},body:JSON.stringify(data)
    });
    if (!response.ok) throw Error(({
      401:"Please activate this phone again.",403:"This phone is not approved for watch management.",
      409:action==="team"?"Phone team changed. Reopen My watches and try again.":"This code is expired or already used. Request a fresh code on the watch.",
      429:"Wait a minute before trying again."
    })[response.status] || "Unable to update watches. Check the connection and reopen My watches.");
    return response.json();
  }
  window.syncWatchTeam=async (org,selected)=>{
    if(busy) throw Error("Wait for watch setup to finish.");
    busy=true;
    try {
      const current=await request("team",{},"sync");
      if(current.managed===false) return;
      if(current.managed!==true) throw Error("Unable to verify watch access. Retry the selection.");
      if(current.linked) throw Error("Use your approved phone to change team.");
      if(org!==current.org || !selected) throw Error("This phone is assigned to Magpas. Contact your unit to change organisation.");
      const model=await request("watches");
      if(!model.teams.includes(selected)) throw Error("This phone is approved for "+model.teams.map(t=>callsignLabel(t)).join(", ")+". Contact your unit for another team.");
      if(model.team!==selected) {
        const result=await request("team",{previous:model.team,team:selected});
        if(result.team!==selected) throw Error("Check the team in My watches.");
      }
      team=selected;
    } catch(error) {
      if(error.name!=="Error") throw Error("Could not confirm the watch team. Reconnect and retry.");
      throw error;
    } finally {
      busy=false;
      if(panel.open) refresh();
    }
  };
  async function refresh(action,data) {
    if (busy) return;
    busy=true;
    form.hidden=true;
    list.replaceChildren();
    status.textContent="Checking linked watches…";
    try {
      if(action) await request(action,data);
      const model=await request("watches");
      team=model.team;
      status.textContent=(action==="link"?"Watch linked. Finish pairing on your watch. ":action==="unlink"?"Watch unlinked. ":"")+
        "Phone team · "+callsignLabel(team)+". Linked watches follow this team when online and between jobs.";
      for(const device of model.watches) {
        const row=document.createElement("div"), name=document.createElement("p"), remove=document.createElement("button");
        name.textContent=device.label+" · "+callsignLabel(device.team);
        remove.textContent="Unlink";
        remove.className="secondary";
        remove.onclick=()=>{
          if(confirm("Unlink "+device.label+"? It will lose access to new airway codes.")) refresh("unlink",{id:device.id});
        };
        row.className="row";row.append(name,remove);list.append(row);
      }
      form.reset();
      form.hidden=false;
    } catch(error) {
      status.textContent=error.message;
      if(action) form.hidden=false;
    } finally {busy=false;}
  }
  panel.addEventListener("toggle",()=>{
    if(panel.open) refresh();
    else {form.reset();list.replaceChildren();}
  });
  form.addEventListener("submit",event=>{
    event.preventDefault();
    if(getOrganisation()!=="Magpas" || getUserName()!==team) {
      status.textContent="Select your assigned Magpas team "+callsignLabel(team)+" before linking.";return;
    }
    const label=$("watchName").value.trim(),code=$("watchCode").value.replace(/\s/g,"");
    if(!label || !/^[0-9]{8}$/.test(code)) {status.textContent="Enter a watch name and eight digits.";return;}
    refresh("link",{label,code});
  });
})();
