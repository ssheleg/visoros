const positions=new Map();
function switchPage(index){
 if(index<0||index>=state.pages.length||state.active===index||!$("overlay").hidden)return;
 const scroller=$("scroll");
 positions.set(current().name,scroller.scrollTop);
 state.active=index; editing=false;save();visorIdentity.push("UI","Стол "+(index+1));draw();
 scroller.scrollTop=positions.get(current().name)||0;
}
function inboxStatus(slot){
 if(!bridge?.inboxState)return "preview";
 try{return bridge.inboxState(slot)}catch{return "unsupported"}
}
function inboxCard(b,slot){
 const status=inboxStatus(slot);
 b.append(el("div",status==="bound"?"Открыть чаты":"Подключить Telegram","note"),
 el("small",({unsupported:"Клиент с виджетом не найден",ready:"Выберите аккаунт в клиенте",bound:"Виджет Android",preview:"Доступно на Android"})[status]));
}
function inboxOpen(slot){
 const status=inboxStatus(slot), items=[];
 if(status==="bound")return bridge.openInbox(slot);
 if(status==="ready"){
   items.push(el("p","Подтвердите виджет Android и выберите нужный аккаунт и чаты в Telegram. Для каждого стола настройте отдельный виджет."),
   btn("Выбрать чаты",()=>{hide();bridge.openInbox(slot)},"inbox","go"));
 }else items.push(el("p",status==="preview"?"Подключение доступно на Android с установленным Telegram.":"На устройстве не найден Telegram с виджетом чатов. Установите официальный клиент и войдите в него, затем откройте этот экран ещё раз."));
 items.push(el("p","Содержимое чатов остаётся в виджете Telegram. Помощник не получает доступ к сообщениям."));
 sheet("Telegram "+slot,...items);
}
function inboxSettings(){
 const items=[el("p","Каждый блок привязывается к виджету в Telegram. Номер указывает место на экране. Аккаунт выбирается в клиенте.")];
 for(let i=1;i<=3;i++){
   items.push(btn("Telegram "+i,()=>inboxOpen(i),"inbox"));
   if(inboxStatus(i)==="bound")items.push(btn("Отключить блок "+i,()=>confirmDo("Убрать виджет?","Вход в Telegram и переписка сохранятся.","Убрать",()=>{bridge.forgetInbox(i);hide()}),null,"danger"));
 }
 sheet("Блоки Telegram",...items);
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
