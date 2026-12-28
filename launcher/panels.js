// The same bounded instrument data works in the authoring kit and on a device.
function panelData(input){
 const {kind,title,values,labels,low,max,unit}=input;
 const fields=["kind","title","values","labels","low","max","unit"];
 if(Object.keys(input).some(k=>!fields.includes(k)))throw Error("field");
 oneOf(kind,["trend","bars","ring","gauge"]);
 const [minCount,maxCount]=({trend:[2,48],bars:[1,8],ring:[2,6],gauge:[1,1]})[kind];
 if(!Array.isArray(values)||values.length<minCount||values.length>maxCount)throw Error("samples");
 const item={kind,title:clean(title),values:values.map(number)};
 if(kind!=="trend"&&values.some(x=>x<0))throw Error("range");
 if(unit!==undefined)item.unit=clean(unit,10);
 for(const [key,data] of [["labels",labels],["low",low]]){
  if(data===undefined)continue;
  if(!Array.isArray(data)||data.length!==values.length)throw Error("length");
  if(key==="labels")item.labels=data.map(x=>clean(x,22));
  else{
   if(kind!=="trend"||data.some((x,i)=>number(x)>values[i]))throw Error("bounds");
   item.low=data.slice();
  }
 }
 if(kind==="ring"&&(max!==undefined||values.every(x=>x===0)))throw Error("ring");
 if(max!==undefined||kind==="gauge"){
  item.max=max===undefined?100:number(max);
  if(item.max<=0||Math.max(...values)>item.max)throw Error("limit");
 }
 return item;
}
function panelImport(data, onCancel){
 if(Object.keys(data).some(k=>!["title","widgets"].includes(k))||!Array.isArray(data.widgets)||!data.widgets.length||data.widgets.length>12)throw Error("kit");
 const batch=clean(data.title);
 const incoming=data.widgets.map(panelData);
 const draft=layout(state);
 let page=draft.pages.find(p=>p.widgets.some(w=>w.type==="instrument"&&w.batch===batch));
 if(!page){
  if(draft.pages.length>=12)return say(tr("You already have 12 desks"));
  let name=batch.slice(0,22);
  for(let n=2;draft.pages.some(p=>p.name===name);n++)name=batch.slice(0,18)+" "+n;
  page={name,widgets:[]};draft.pages.push(page);
 }
 const updates=[];
 incoming.forEach((spec,index)=>{
  const prior=draft.pages.flatMap(p=>p.widgets).find(w=>w.type==="instrument"&&w.batch===batch&&w.index===index);
  if(prior){if(prior.title===prior.spec.title)prior.title=spec.title;prior.spec=spec;updates.push(index)}
  else page.widgets.push({type:"instrument",batch,index,title:spec.title,spec,color:"dark",wide:!["ring","gauge"].includes(spec.kind)});
 });
 if(page.widgets.length>24)return say(tr("Not enough room on this desk"));
 draft.active=draft.pages.indexOf(page);
 const checked=layout(draft), original=JSON.stringify(state);
 confirmDo(tr("Panel «")+batch+"»", tr("Widgets to update · ")+updates.length+tr(". New · ")+(incoming.length-updates.length)+".\n"+incoming.map(v=>v.title).join("\n")+tr("\n\nPanel values stay on this device and appear in desk exports."), tr("Apply"),()=>{
  if(original!==JSON.stringify(state))return say(tr("Desks changed. Reopen the file"));
  const previous=state;state=checked;
  if(!save()){state=previous;return}
  editing=false;hide();draw();$("scroll").scrollTop=0;
  window.visorBeacon?.emit("ok", "Built");
 });
 if(onCancel)$("body").lastElementChild.onclick=onCancel;
}
function panelDetails(w,i){
 const v=w.spec;
 sheet(w.title,el("p",w.batch+tr(" · File data")),instrumentChart(v),
 ...v.values.map((n,j)=>el("div",(v.labels?.[j]||String(j+1))+" · "+(v.low?v.low[j]+" … ":"")+n+" "+(v.unit||""),"option")),
 btn(tr("Edit widget"),()=>edit(i,w),"edit"),btn(tr("Import panel"),()=>pick("panel"),"import"));
}
