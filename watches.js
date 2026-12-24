(() => {
  const panel=$("watchSetup"), form=$("linkWatch"), list=$("linkedWatches"), status=$("watchStatus");
  let busy=false, team;
  async function request(action,data={}) {
    const key=localStorage.getItem("timestamp_live_qr_device");
    if (!key) throw Error("Activate this phone before linking a watch.");
    const response=await fetch("https://timestamp-wear-live.dr-nick.workers.dev/api/me/"+action,{
      method:"POST",cache:"no-store",credentials:"omit",redirect:"error",
      headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},body:JSON.stringify(data)
    });
    if (!response.ok) throw Error(({
      401:"Please activate this phone again.",403:"This phone is not approved for watch management.",
      409:"This code is expired or already used. Request a fresh code on the watch.",
      429:"Wait a minute before trying again."
    })[response.status] || "Unable to update watches. Check the connection and reopen My watches.");
    return response.json();
  }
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
        "Phone QR team · "+callsignLabel(team);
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
