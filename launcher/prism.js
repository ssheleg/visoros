window.visorPrism = (() => {
  const local=(en,ru)=>language==="ru"?ru:en;
  const tones=[["forest","Matrix"],["dawn",tr("Visor")],["plum",tr("Ultraviolet")],
    ["amber",local("Amber","Янтарь")],["ice",local("Ice","Лёд")],["rose",local("Rose","Роза")]];
  function open(){
    let chosen=state.tone, before;
    const error=()=>say(tr("Changes not saved. Check free space"));
    try {before=localStorage.getItem("visor1")} catch {return error()}
    const view=el("div",null,"prism"), group=el("div",null,"prism-grid");
    const info=el("div"), name=el("strong"), sample=local("Sample signal","Пример сигнала");
    name.setAttribute("aria-live","polite");
    info.append(name,el("small",sample),instrumentChart({kind:"trend",title:sample,
      values:[3,5,4,6,3,4,2,7,5,9,6,8,7,10]}));
    if(ownerPack?.points){
      const face=el("canvas");
      face.setAttribute("aria-hidden","true");
      signalFrame(face,1500,true);
      view.append(face);
    }
    view.append(info);
    function choose(key){
      chosen=view.dataset.tone=key;
      name.textContent=tones.find(t=>t[0]===key)[1];
      for(const b of group.children)b.setAttribute("aria-pressed",String(key===b.dataset.tone));
    }
    for(const [key,text] of tones){
      const b=btn(text,()=>choose(key),null,"swatch");
      b.dataset.tone=key;
      group.append(b);
    }
    choose(chosen);
    function apply(){
      try {
        if(before!==localStorage.getItem("visor1"))
          return say(local("Desks changed. Reload Visor.","Столы изменились. Перезапустите Visor."));
      } catch {return error()}
      const old=state;
      state={...old,tone:chosen};
      if(!save()){state=old;return}
      hide();draw();
    }
    sheet(local("Desk colors","Цвета столов"),view,group,
      btn(local("Apply to all desks","Применить ко всем столам"),apply,null,"go"),btn(tr("Cancel"),hide));
  }
  return {tones,open};
})();
