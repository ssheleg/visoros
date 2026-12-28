// HomeDroid v2.1.1 public module facts, independently presented. Estimates in decimal MB.
// Null sizes have no fixed cost. No setup commands, credentials or URLs in a plan.
const hdModules = [
 ["files",tr("Files and SFTP"),null,0,tr("Transfer files between devices")],
 ["caddy","Caddy",null,0,tr("Local website")],
 ["syncthing","Syncthing",35,0,tr("Folder sync")],
 ["mosquitto","Mosquitto",15,0,tr("MQTT for sensors")],
 ["homeassistant","Home Assistant",900,1,tr("Core without USB, Bluetooth or OS add-ons")],
 ["node-red","Node-RED",120,1,tr("Home automation")],
 ["immich","Immich",1600,1,tr("Photo backups without face recognition")],
 ["jellyfin","Jellyfin",420,1,tr("Video library · Allow 2 GB of free space")],
 ["navidrome","Navidrome",215,0,tr("Music library")],
 ["audiobookshelf","Audiobookshelf",430,1,tr("Books and podcasts")],
 ["aria2","aria2",5,0,tr("Download queue")],
 ["qbittorrent","qBittorrent",60,0,tr("Torrents and media")],
 ["llama","llama.cpp",null,1,tr("Local GGUF model · Android 10+")],
 ["opencode","OpenCode",400,1,tr("Coding assistant")],
 ["n8n","n8n",1500,1,tr("Workflows")],
 ["adguard","AdGuard Home",40,0,tr("Local DNS")],
 ["vaultwarden","Vaultwarden",200,0,tr("Password vault")],
 ["stalwart","Stalwart",230,0,tr("Mail")],
 ["minecraft","Minecraft",350,1,tr("Paper server")],
 ["filex","FileX",230,1,tr("File sharing")],
 ["romm","RomM",1100,1,tr("Game library")],
 ["fireshare","Fireshare",550,1,tr("Video sharing")],
 ["opentubex-sync","OpenTubeX Sync",90,1,tr("OpenTubeX sync")],
 ["ytptube","YTPTube",1200,1,tr("Video archive")],
 ["brightbean","BrightBean",450,1,tr("Post scheduling")],
 ["prowlarr","Prowlarr",230,0,tr("Indexers")],
 ["radarr","Radarr",250,0,tr("Movie library")],
 ["sonarr","Sonarr",260,1,tr("TV library")],
 ["seerr","Seerr",400,1,tr("Media requests")],
 ["holyarrs","HolyArrs",60,0,tr("Media management")]
];
// Approximate working ranges from upstream's published sizing table, not a reservation.
const hdRam={files:[10,10],caddy:[40,60],syncthing:[40,150],mosquitto:[5,15],
 homeassistant:[300,500],"node-red":[110,150],immich:[800,1500],jellyfin:[200,450],
 navidrome:[45,60],audiobookshelf:[115,125],aria2:[10,30],qbittorrent:[40,150],
 opencode:[340,600],n8n:[400,650],adguard:[40,100],vaultwarden:[30,90],stalwart:[80,200],
 filex:[70,200],romm:[450,800],fireshare:[200,400],"opentubex-sync":[20,40],ytptube:[135,400],
 brightbean:[220,450],prowlarr:[150,200],radarr:[180,300],sonarr:[180,300],seerr:[190,300],holyarrs:[90,200]};
function hdBudget(all,s){
 const low=all.reduce((a,x)=>a+(hdRam[x[0]]?.[0]||0),75);
 const high=all.reduce((a,x)=>a+(hdRam[x[0]]?.[1]||0),75);
 const unknown=all.filter(x=>!hdRam[x[0]]).map(x=>x[1]);
 return tr("RAM ≈ ")+low+"…"+high+tr(" MB")+(unknown.length?" + "+unknown.join(", "):"")+
  (s.available!==null&&high*1e6>s.available?tr(" · Low memory"):"");
}
function hdSnapshot(){
 const source=feeds.find(f=>f.id==="hd-snapshot");
 if(!source)return null;
 const n=el("div",null,"hd-rack");
 n.append(el("small",tr("HomeDroid snapshot · ")+stamp(source)));
 const get=id=>source.metrics.find(m=>m.id===id)?.value;
 if(get("server")===0||get("server")===1)n.append(el("div",get("server")?tr("Server was on"):tr("Server was off")));
 if(Number.isInteger(get("running"))&&Number.isInteger(get("total")))n.append(el("div",tr("Services · ")+get("running")+" / "+get("total")));
 for(const [key,name] of [["ram",tr("RAM")],["storage",tr("Disk")],["battery",tr("Battery")]]){
   const value=get(key);if(!Number.isFinite(value)||value<0||value>100)continue;
   const row=el("div",null,"hd-meter"),meter=el("progress");
   meter.max=100;meter.value=value;meter.setAttribute("aria-label",name);
   row.append(el("span",name),meter,el("span",value+"%"));n.append(row);
 }
 return n;
}
const hdKey="visor.server.plan.1";
function hdRead(host) {
 let d={state:"preview"};
 if(host)try{d=JSON.parse(host.serverInfo());if(!d||typeof d!=="object")throw Error()}catch{d={state:"unknown"}}
 const arch=["arm64-v8a","x86_64","armeabi-v7a"].includes(d.abi)?d.abi:null;
 let t={};
 try{t=JSON.parse(host.telemetry())||{}}catch{}
 const ok=n=>Number.isSafeInteger(n)&&n>=0;
 const allow=x=>!host||!!arch&&(!x[3]||arch!=="armeabi-v7a")&&(x[0]!=="llama"||d.api>=29);
 let saved=[];
 try{const ids=JSON.parse(localStorage.getItem(hdKey));if(Array.isArray(ids))saved=ids}catch{}
 const chosen=hdModules.filter(x=>saved.includes(x[0])&&allow(x));
 const ram=ok(t.ramTotal)?t.ramTotal:null, disk=ok(t.diskFree)?t.diskFree:null;
 const lite=arch==="armeabi-v7a"||ram!==null&&ram<3*1024**3;
 const status=({preview:tr("Preview · Launch on Android"),verified:tr("HomeDroid installed"),missing:tr("HomeDroid not installed"),untrusted:tr("HomeDroid signature mismatch")})[d.state]||tr("App status unknown");
 const available=ram!==null&&ok(t.ramUsed)&&t.ramUsed<=ram?ram-t.ramUsed:null;
 return {d,arch,allow,chosen,ram,disk,lite,status,available};
}
function hdSummary(s){
 const node=el("div",null,"hd-rack");
 const head=el("div",null,"hd-head");
 head.append(el("b",s.arch?(s.lite?"LITE":"SERVER"):"LAB"),el("span",s.arch||"ANDROID"));
 node.append(head,el("div",s.status+(s.d.state==="verified"&&/^[0-9.]{1,14}$/.test(s.d.version)?" · "+s.d.version:""),"hd-state"));
 const info=el("small",s.chosen.length?tr("Planned · ")+s.chosen.map(x=>x[1]).join(" / "):tr("Choose modules for this phone"));
 node.append(info);
 if(s.chosen.length)node.append(el("small",hdBudget(s.chosen,s)));
 return node;
}
function serverCard(tile){tile.append(hdSummary(hdRead(bridge)));const snap=hdSnapshot();if(snap)tile.append(snap)}
function hdPlanner(host){
 const s=hdRead(host), box=el("div",null,"hd-list"), estimate=el("p");estimate.id="hdEstimate";
 const options=[];
 const selected=()=>options.filter(v=>v.input.checked&&!v.input.disabled).map(v=>v.x);
 const update=()=>{
   const all=selected(),mb=all.reduce((a,x)=>a+(x[2]||0),0);
   estimate.textContent=tr("Selected ")+all.length+" · "+(mb?"≈ "+mb+tr(" MB"):tr("size unknown"))+
    (s.disk!==null&&mb*1e6>s.disk?tr(" · Not enough space"):"")+(all.length?" · "+hdBudget(all,s):"");
 };
 for(const x of hdModules){
   const row=el("label");row.dataset.module=x[0];
   const input=el("input");input.type="checkbox";input.checked=s.chosen.includes(x);
   input.disabled=!s.allow(x);input.onchange=update;
   const body=el("span",x[1]);body.append(el("small",x[4]));
   row.append(input,body,el("small",input.disabled?(s.arch?tr("64-bit"):tr("ABI required")):x[2]?x[2]+tr(" MB"):""));
   options.push({x,input});box.append(row);
 }
 const preset=(title,ids)=>btn(title,()=>{for(const {x,input} of options)input.checked=!input.disabled&&ids.includes(x[0]);update()},"server");
 update();
 sheet(tr("Server plan"),el("small",tr("HomeDroid 2.1.1 · Estimates exclude Linux, models and your files. Saving a plan installs nothing.")),
   preset(tr("Files and web"),["files","caddy","syncthing"]),
   preset(tr("Sensors and home"),["mosquitto","homeassistant","node-red"]),
   preset(tr("Media library"),["navidrome","jellyfin","immich"]),
   box,estimate,btn(tr("Save plan"),()=>{
     try{localStorage.setItem(hdKey,JSON.stringify(selected().map(x=>x[0])))}catch{return say(tr("Could not save this plan on the device"))}
     draw();serverOpen(host)
   },"edit","go"),btn(tr("Back"),()=>serverOpen(host),"prev"));
}
function serverOpen(host=bridge){
 const s=hdRead(host),d=s.d, rows=[hdSummary(s)];
 const act=(title,id)=>btn(title,()=>{try{host.serverAction(id)}catch{say(tr("Action unavailable"))}},"server");
 if(d.state==="verified"){
   rows.push(act(tr("Open HomeDroid"),0));
   for(const [key,i,name] of [["status",1,tr("status")],["clock",2,tr("clock")]]){
     if(!["ready","bound"].includes(d[key])){rows.push(el("small",tr("Widget unavailable · ")+name));continue}
     const bound=d[key]==="bound";
     rows.push(act((bound?tr("Open "):tr("Connect "))+name,i));
     if(bound)rows.push(btn(tr("Remove ")+name,()=>{
       sheet(tr("Remove widget?"),el("p",tr("The server will keep running. You can reconnect the widget later.")),
        btn(tr("Remove"),()=>{host.serverAction(i+2);hide()},"close"),btn(tr("Cancel"),()=>serverOpen(host),"prev"))
     },"close"));
   }
   rows.push(el("small",tr("The HomeDroid widget shows service status. Updates may take time.")));
 }else if(d.state==="missing"||d.state==="untrusted"){
   rows.push(el("p",d.state==="missing"?tr("Choose this APK for your phone · ")+(s.arch||tr("after checking the architecture"))+".":tr("Signature differs from release 2.1.1. Widget connection unavailable.")),
   act(tr("GitHub release"),5));
 }
 if(d.heat>=3)rows.push(el("p",tr("Phone is hot. Let it cool before starting heavy services.")));
 if(d.saving===true)rows.push(el("small",tr("Battery saver may stop the server.")));
 if(d.state==="verified"&&d.version!=="2.1.1")rows.push(el("small",tr("The 2.1.1 catalog may differ from your installed version.")));
 if(s.lite)rows.push(el("small",tr("Start with one service. Check the temperature and test with the screen off.")));
 rows[0].id="hdPlan";
 const snapshot=hdSnapshot();if(snapshot)rows.push(snapshot);
 rows.push(btn(tr("Choose modules"),()=>hdPlanner(host),"apps","go"),
  btn(tr("Setup steps"),()=>sheet(tr("First launch"),
   el("p",tr("1. Open HomeDroid. Set a dashboard password on the phone. Leave remote access off.")),
   el("p",tr("2. Open Modules. Install services one at a time. Create each administrator account immediately.")),
   el("p",tr("3. Check the dashboard and restore a test file. If needed, then set up Tailscale or Cloudflare Tunnel in HomeDroid.")),
   el("p",tr("4. Return to Visor and connect the status widget. Use the dashboard address shown in HomeDroid.")),
   btn(tr("Back"),()=>serverOpen(host),"prev")),"journal"),
  btn(tr("Snapshot from another phone"),()=>sheet(tr("Server snapshot"),el("p",tr("Choose a Visor file from the HomeDroid adapter. It shows the server at the time of export.")),btn(tr("Choose snapshot"),()=>pick("server"),"import"),btn(tr("Sources and updates"),sources,"refresh"),btn(tr("Back"),()=>serverOpen(host),"prev")),"import"),
  btn(tr("Update"),()=>serverOpen(host),"refresh"));
 sheet(tr("Home server"),...rows);
}
