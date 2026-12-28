const {webkit}=require("playwright"),assert=require("node:assert/strict");
const example=require("../kit/example.json");
(async()=>{
 const b=await webkit.launch(process.env.WEBKIT_BIN?{executablePath:process.env.WEBKIT_BIN}:{});
 try{
 const p=await b.newPage({viewport:{width:320,height:620},reducedMotion:"reduce"});
 const errors=[];p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(7500);
 await p.addInitScript(() => localStorage.setItem("visor.language.1", "ru"));
 await p.goto(require('node:url').pathToFileURL(process.env.VISOR_HTML).href);
 const press=name=>p.getByRole("button",{name,exact:true}).last().click();
 await p.waitForSelector("#clock svg");
 assert.equal(await p.locator("#title").count(),1);
 assert.equal(await p.locator("#home.calm").count(),1);
 await press("Шаблоны и помощник");assert.equal(await p.locator("#sheet h2").innerText(),"Настройка помощника");await press("Закрыть");
 const swipe=(x,y)=>p.evaluate(([x,y])=>{
 const touch=(type,dx,dy)=>{const event=new Event(type,{bubbles:true,cancelable:true});
 event.touches=event.changedTouches=[{clientX:150+dx,clientY:100+dy}];$("grid").dispatchEvent(event)};
 touch("touchstart",0,0);touch("touchend",x,y);
 },[x,y]);
 await p.evaluate(()=>$("scroll").scrollTop=85);
 await swipe(-15,100);assert.equal(await p.evaluate(()=>state.active),0);
 await swipe(-110,5);assert.equal(await p.evaluate(()=>state.active),1);
 await swipe(120,12);assert.equal(await p.evaluate(()=>$("scroll").scrollTop),85);
 await press("TG 2");await press("Telegram 2");assert.match(await p.locator("#body").innerText(),/Android/);await press("Закрыть");
 const send=data=>p.evaluate(x=>receive("panel",JSON.stringify(x)),data);
 const layout=()=>p.evaluate(()=>JSON.stringify(state));
 const before=await layout();
 await send(example);await press("Отмена");assert.equal(await layout(),before);
 await send({...example,widgets:[{kind:"trend",title:"X",values:[1]}]});assert.equal(await layout(),before);
 await send(example);await press("Применить");
 assert.equal(await p.locator("#grid [data-type=instrument]").count(),4);
 await p.reload();await p.waitForSelector("#grid [data-type=instrument]");
 assert(await p.evaluate(()=>$("grid").scrollWidth<=$("grid").clientWidth));
 const current=await p.evaluate(()=>current().name);
 const updated=structuredClone(example);updated.widgets[0].values[0]=23;
 await send(updated);await press("Применить");
 assert.equal(await p.evaluate(()=>cards()[0].spec.values[0]),23);
 assert.equal(await p.evaluate(()=>cards().length),4);
 assert.equal(await p.evaluate(()=>current().name),current);
 assert.deepEqual(errors,[]); console.log("PASS: console, motion, page gestures, position, Telegram, panel creation and update");
 }finally{await b.close()}
})().catch(e=>{console.error(e.message);process.exit(1)});
