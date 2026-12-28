// Device preferences are separate from portable pages and data grants.
const visorIdentity=(()=>{
 const log=[],store="visorDisplay3";
 let prefs={mark:ownerPack.points?"signal":"classic",boot:true,lines:4,detail:true};
 try{
  const c=JSON.parse(localStorage.getItem(store));
  if(c&&["signal","still","classic","off"].includes(c.mark)&&[2,4,8].includes(c.lines))
    prefs={mark:c.mark==="classic"&&!c.chosen&&ownerPack.points?"signal":c.mark,boot:!!c.boot,lines:c.lines,detail:!!c.detail};
 }catch{}
 let stopMark,stopBoot;
 function push(tag,label){
  log.unshift({tag,label,time:new Date().toTimeString().slice(0,8)});
  if(log.length>40)log.pop();
  document.querySelectorAll(".event-stream").forEach(n=>rows(n));
 }
 function rows(n,full=false){
  const limit=full?40:prefs.lines;
  n.replaceChildren(...log.slice(0,limit).map(entry=>{
    let line=el("div",null,"log-row");
    if(prefs.detail)line.append(el("small",entry.time));
    line.append(el("span",entry.tag),el("div",entry.label));
    return line;
  }));
 }
 function card(b){let list=el("div",null,"event-stream");rows(list);b.append(list)}
 function view(){
  const n=el("div",null,"event-stream");rows(n,true);
  sheet(tr("Console"),el("p",tr("This session only. The log excludes command text and messages.")),
    n,btn(tr("Local command"),()=>agentOpen(),"agent","go"),
    btn(tr("Console style"),()=>settingsView(),"settings"),
    btn(tr("Clear log"),()=>{log.length=0;hide();draw()},"close"));
 }
 function settingsView(){
  sheet(tr("Logo and console"),
   select(tr("Logo"),"badgeStyle",[...(ownerPack.points?[["signal",ownerPack.mark+tr(" · Signal")],["still",ownerPack.mark+tr(" · Static")]]:[]),["classic","Visor"],["off",tr("Clock only")]],prefs.mark),
   select(tr("Startup animation"),"introStyle",[["1",tr("On")],["0",tr("Off")]],prefs.boot?"1":"0"),
   select(tr("Lines in widget"),"logLines",[["2","2"],["4","4"],["8","8"]],String(prefs.lines)),
   select(tr("Log format"),"logTime",[["1",tr("Show time")],["0",tr("Compact")]],prefs.detail?"1":"0"),
   btn(tr("Save"),()=>{
    const next={chosen:true,mark:$("badgeStyle").value,boot:$("introStyle").value==="1",lines:Number($("logLines").value),detail:$("logTime").value==="1"};
    try{localStorage.setItem(store,JSON.stringify(next))}catch{return say(tr("Could not save"))}
    prefs=next;hide();apply();push("UI",tr("Settings saved"));draw();
   },"settings","go"),
   btn(tr("Replay startup"),()=>{hide();start(true)},"refresh"));
 }
 const dial=$("dial"),mark=el("canvas"),home=$("home");
 mark.className="signal-mark";dial.append(mark);
 function apply(){
  if(stopMark)stopMark();
  const active=!!ownerPack.points&&["signal","still"].includes(prefs.mark);
  home.classList.toggle("branded",active);home.classList.toggle("no-mark",prefs.mark==="off");
  if(active){
    if(prefs.mark==="signal")stopMark=signalStart(mark,{boot:false});
    else signalFrame(mark,1500,true);
  }
  dial.setAttribute("role","button");dial.tabIndex=0;
  dial.setAttribute("aria-label",tr("Logo and console"));dial.onclick=settingsView;
  dial.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();settingsView()}};
 }
 function start(force=false){
  if(!force&&!prefs.boot)return;
  if(!ownerPack.points||prefs.mark==="off"||prefs.mark==="classic"){
   if(force)say(tr("Choose a brand mark for the startup animation"));return;
  }
  if(stopBoot)stopBoot();
  const panel=$("startup"),surface=$("bootLogo");
  panel.hidden=false;
  $("bootName").textContent=ownerPack.mark;
  $("scroll").setAttribute("inert","");$("dock").setAttribute("inert","");
  function close(){
    if(panel.hidden)return;
    if(stopBoot)stopBoot();
    panel.hidden=true;$("scroll").removeAttribute("inert");$("dock").removeAttribute("inert");
  }
  panel.onclick=close;
  if(prefs.mark==="still"||home.classList.contains("calm")){
    signalFrame(surface,1500,true);
    const timer=setTimeout(close,580);stopBoot=()=>clearTimeout(timer);
  }else stopBoot=signalStart(surface,{done:close});
 }
 apply();
 push("SYS",bridge?tr("Android services"):tr("Preview"));
 push("UI",tr("Desks loaded"));
 push("APP",tr("Local assistant ready"));
 return {push,card,view,settingsView,start};
})();
function consoleOpen(){visorIdentity.view()}
