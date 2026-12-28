// Opening a draft is not delivery. The authorized messaging client owns confirmation.
const hubName=ownerPack.hub||tr("Projects");
function hubCard(b){
 b.append(el("div",hubName+" CEO","hub-name"),
 el("small",ownerPack.handle?tr("Open chat in Telegram"):tr("Chat not configured")));
}
function hubOpen(){
 const rows=[el("p",tr("The selected file supplies desk updates. Ask in chat for the latest status."))];
 if(ownerPack.handle){
  rows.push(el("div","@"+ownerPack.handle,"hub-contact"));
  if(bridge?.ceoAvailable&&!bridge.ceoAvailable())rows.push(el("p",tr("No supported Telegram app on this device. You can still prepare drafts here.")));

  function openDraft(text){
   if(!bridge?.ceoDraft)return say(tr("Chat requires a Telegram client on Android"));
   bridge.ceoDraft(ownerPack.handle,text);
  }
  rows.push(btn(tr("Open chat"),()=>openDraft(""),"inbox","go"));
  for(const [label,prompt] of [[tr("Request status"),tr("What is the status of VisorOS? What is done, what is blocked and what comes next?")],[tr("Create task"),tr("Add this task to VisorOS · ")],[tr("Ask a question"),""]]){
   rows.push(btn(label,()=>sheet(label,field(tr("Message for the CEO"),"ceoText",prompt,"textarea",600),
    el("p",tr("Check the text and account. Send the message in Telegram and look for task confirmation in the same chat.")),
    btn(tr("Open draft"),()=>{
      let v=$("ceoText").value.trim();
      if(!v||v===prompt.trim()&&label===tr("Create task"))return say(tr("Complete the message"));
      openDraft(v);
    },"arrow","go"),btn(tr("Back"),hubOpen))));
  }
 }else rows.push(el("p",tr("This build has no CEO channel configured.")));
 for(const f of feeds)rows.push(btn(f.name+" · "+stamp(f),()=>sheet(f.name,el("p",tr("Snapshot ")+stamp(f)),...f.metrics.map(m=>el("div",m.label+" · "+metric(m),"option")),btn(tr("Back"),hubOpen)),"chart"));
 rows.push(btn(tr("Project sources"),sources,"board"));
 sheet(hubName+" CEO",...rows);
}
