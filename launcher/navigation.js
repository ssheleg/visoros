const positions=new Map();
function switchPage(index){
 if(index<0||index>=state.pages.length||state.active===index||!$("overlay").hidden)return;
 const scroller=$("scroll");
 positions.set(current().name,scroller.scrollTop);
 state.active=index; editing=false;save();visorIdentity.push("UI",tr("Desk ")+(index+1));draw();
 document.dispatchEvent(new Event("visor:desk"));
 scroller.scrollTop=positions.get(current().name)||0;
}
function inboxStatus(slot){
 if(!bridge?.inboxState)return "preview";
 try{return bridge.inboxState(slot)}catch{return "unsupported"}
}
function inboxCard(b,slot){
 const status=inboxStatus(slot);
 b.append(el("div",status==="bound"?tr("Open chats"):tr("Connect Telegram"),"note"),
 el("small",({unsupported:tr("No client with a chat widget"),ready:tr("Choose an account in the app"),bound:tr("Android widget"),preview:tr("Available in Android")})[status]));
}
function inboxOpen(slot){
 const status=inboxStatus(slot), items=[];
 if(status==="bound")return bridge.openInbox(slot);
 if(status==="ready"){
   items.push(el("p",tr("Approve the Android widget, then choose the account and chats in Telegram. Set up one widget per desk.")),
   btn(tr("Choose chats"),()=>{hide();bridge.openInbox(slot)},"inbox","go"));
 }else items.push(el("p",status==="preview"?tr("Connect on Android with Telegram installed."):tr("No Telegram chat widget found. Install the official app, sign in and reopen this screen.")));
 items.push(el("p",tr("Chats stay in the Telegram widget. The assistant cannot read messages.")));
 sheet("Telegram "+slot,...items);
}
function inboxSettings(){
 const items=[el("p",tr("Each slot links to a Telegram widget. The number marks its screen position. Choose the account in Telegram."))];
 for(let i=1;i<=3;i++){
   items.push(btn("Telegram "+i,()=>inboxOpen(i),"inbox"));
   if(inboxStatus(i)==="bound")items.push(btn(tr("Disconnect slot ")+i,()=>confirmDo(tr("Remove widget?"),tr("You will stay signed in to Telegram and keep your messages."),tr("Remove"),()=>{bridge.forgetInbox(i);hide()}),null,"danger"));
 }
 sheet(tr("Telegram slots"),...items);
}
let swipe;
$("scroll").addEventListener("touchstart",e=>{
 swipe=e.touches.length===1&&!e.target.closest("#pages,input,select,textarea")?e.touches[0]:null;
},{passive:true});
$("scroll").addEventListener("touchcancel",()=>swipe=null);
$("scroll").addEventListener("touchend",e=>{
 if(!swipe||!e.changedTouches.length)return;
 const end=e.changedTouches[0], dx=end.clientX-swipe.clientX, dy=end.clientY-swipe.clientY;
 swipe=null;
 if(Math.abs(dx)>55&&Math.abs(dx)>1.65*Math.abs(dy)){
   if(e.cancelable)e.preventDefault();
   switchPage(state.active+(dx<0?1:-1));
 }
},{passive:false});
document.addEventListener("keydown",e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||!$("overlay").hidden)return;
 if(e.key==="ArrowLeft")switchPage(state.active-1);
 if(e.key==="ArrowRight")switchPage(state.active+1);
 if(e.key==="/"){e.preventDefault();agentOpen()}
});
