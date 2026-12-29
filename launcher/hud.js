// The dial is a clock. The surrounding glyphs are atmospheric, never telemetry.
const hud = (() => {
 const home=$("home"), canvas=$("rain"), context=canvas.getContext("2d");
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 let frame=0, last=-1000, tint="", visible=true, frozen=false;
 try{frozen=localStorage.getItem("visorStill")==="yes"}catch{}
 const chars="010110110001アイカソホキクタヌユシツナヲラリスコノヤア<>:|/{}#";
 const noise=n=>{let v=Math.sin(n*91.73+37.8)*12478;return v-Math.floor(v)};
 const dial=$("dial");
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
 svg.setAttribute("viewBox","0 0 160 160");
 svg.setAttribute("class","reticle");
 const add=(name,attr)=>{let item=document.createElementNS(svg.namespaceURI,name);for(const [k,v] of Object.entries(attr))item.setAttribute(k,v);svg.append(item);return item};
 for(let i=0;i<120;i++){
  const a=i*Math.PI/60, r=i%10===0?66:i%5===0?69:72;
  add("line",{x1:80+r*Math.sin(a),y1:80-r*Math.cos(a),x2:80+75*Math.sin(a),y2:80-75*Math.cos(a),stroke:"currentColor","stroke-width":i%10===0?1.5:.65,opacity:i%5===0?.85:.45})
 }
 add("circle",{cx:80,cy:80,r:63,fill:"none",stroke:"currentColor","stroke-width":.7,opacity:.43,"stroke-dasharray":"2 3"});
 const second=add("circle",{cx:80,cy:80,r:78,fill:"none",stroke:"currentColor","stroke-width":1.6,transform:"rotate(-90 80 80)"});
 dial.prepend(svg);
 function time(){
  const now=new Date(), digits=String(now.getHours()).padStart(2,"0")+String(now.getMinutes()).padStart(2,"0");
  if($("clock").dataset.value!==digits){
   $("clock").dataset.value=digits;
   $("clock").setAttribute("aria-label",digits.slice(0,2)+":"+digits.slice(2));
   const segment=["abcdef","bc","abged","abgcd","fgbc","afgcd","afgecd","abc","abcdefg","abcdfg"];
   const paths=["M5 1H25L28 4L25 7H5L2 4Z","M26 8L29 5L32 8V24L29 27L26 24Z","M26 31L29 28L32 31V47L29 50L26 47Z","M5 48H25L28 51L25 54H5L2 51Z","M-2 31L1 28L4 31V47L1 50L-2 47Z","M-2 8L1 5L4 8V24L1 27L-2 24Z","M5 24.5H25L28 27.5L25 30.5H5L2 27.5Z"];
   const display=svg.cloneNode(false);display.setAttribute("class","digits");display.setAttribute("viewBox","0 0 174 56");
   Array.from(digits).forEach((n,j)=>paths.forEach((d,i)=>{
    const segmentPath=document.createElementNS(svg.namespaceURI,"path");
    segmentPath.setAttribute("d",d);segmentPath.setAttribute("transform","translate("+(3+40*j+(j>1?14:0))+" 0)");
    segmentPath.setAttribute("fill","currentColor");segmentPath.setAttribute("opacity",segment[Number(n)].includes("abcdefg"[i])?1:.066);display.append(segmentPath);
   }));
   for(let y of [15,34]){
    let dot=document.createElementNS(svg.namespaceURI,"rect");
    for(let [k,v] of Object.entries({x:83,y,width:6,height:7,fill:"currentColor",rx:1}))dot.setAttribute(k,v);
    display.append(dot)
   }
   $("clock").replaceChildren(display);
  }
  $("seconds").textContent=String(now.getSeconds()).padStart(2,"0");
  second.setAttribute("stroke-dasharray",(Math.PI*156*now.getSeconds()/60)+" 500");
 }
 function paint(t){
  const w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(devicePixelRatio||1,2);
  if(!w||!h||!context)return;
  if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
   canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  }
  context.setTransform(scale,0,0,scale,0,0);context.clearRect(0,0,w,h);
  context.font="10px monospace";context.fillStyle=tint;
  const rows=Math.ceil(h/12)+15;
  for(let col=0;col<w/11;col++){
   const k=noise(col),head=(k*rows+t*(.0028+k*.004))%rows;
   for(let row=0;row<rows-14;row++){
    const dist=(head-row+rows)%rows;
    if(dist>15)continue;
    context.globalAlpha=(1-dist/15)**2*(dist<1?.85:.53)*(col*11<w*.55?.18:1);
    const s=noise(col*300+row+Math.floor(t/470+col/30));
    context.fillText(chars[Math.floor(s*chars.length)],col*11,row*12);
   }
  }
  context.globalAlpha=1;
 }
 function animate(now){
  if(now-last>80){paint(now);last=now}
  frame=requestAnimationFrame(animate)
 }
 function update(){
  cancelAnimationFrame(frame);
  tint=getComputedStyle(home).getPropertyValue("--mint").trim();
  const calm=frozen||reduced.matches||home.hasAttribute("data-reserve");
  home.classList.toggle("calm",calm);
  if(!visible||document.hidden||!$("overlay").hidden)return;
  paint(0);
  if(!calm)frame=requestAnimationFrame(animate);
 }
 if("IntersectionObserver" in window)new IntersectionObserver(items=>{visible=items[0].isIntersecting;update()}).observe(canvas);
 if(reduced.addEventListener)reduced.addEventListener("change",update);
 document.addEventListener("visibilitychange",update);
 window.addEventListener("resize",update);
 new MutationObserver(update).observe($("overlay"),{attributes:true,attributeFilter:["hidden"]});
 new MutationObserver(update).observe(home,{attributes:true,attributeFilter:["data-tone","data-reserve"]});
 setInterval(()=>{if(!document.hidden&&visible)time()},1000);
 time();update();
 return {action:()=>btn(frozen?tr("Start animation"):tr("Stop animation"),()=>{
  frozen=!frozen;
  try{localStorage.setItem("visorStill",frozen?"yes":"no")}catch{}
  hide();update();if(reduced.matches&&!frozen)say(tr("Reduced motion is on in system settings"));
 },"sun")};
})();
