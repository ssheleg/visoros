// Device choices stay local. A new workspace is written only after review.
(() => {
  const l = (en, ru) => language === "ru" ? ru : en;
  const catalog = visorCatalog.blocks;
  const copy = {
    today:"Задачи на день и следующий шаг", focus:"Запустить таймер для работы",
    routines:"Настроить напоминания и проверить запуски",agent:"Задать вопрос или вызвать команду",
    note:"Записать короткую заметку",count:"Отмечать привычку касанием",
    weather:"Выбрать город для прогноза",board:"Подключить данные проекта",
    chart:"Следить за показателем проекта",instrument:"Загрузить панель из файла JSON",
    hub:"Посмотреть проекты и подготовить сообщение",inbox:"Выбрать виджет аккаунта Telegram",
    pin:"Закрепить приложение",system:"Проверить заряд, память и место",
    gadgets:"Посмотреть подключённые устройства",server:"Спланировать домашний сервер",
    journal:"Проверить события сеанса",
  };
  const names = {daily:"План на день",project:"Мой проект",lab:"Лаборатория",field:"В пути"};
  const source = {local:l("Offline","Локально"),network:l("Network","Сеть"),file:l("File","Файл"),
    android:"Android",profile:l("Profile","Профиль"),device:l("Device","Устройство")};
  const purpose = b => l(b.purpose,copy[b.kind]);
  const byKind = k => catalog.find(b=>b.kind===k);
  const title = p => l(p.title,names[p.id]);
  const err = () => say(tr("Changes not saved. Check free space"));
  const grid = (...children) => {
    const n=el("div",null,"welcome-row");n.append(...children);return n;
  };
  function action(name, text, glyph, click) {
    const b=btn(name,click,glyph,"option block-option");
    const span=b.querySelector("span");
    span.append(el("small",text));
    return b;
  }
  function live(b,kind) {
    const n=el("div",null,"live-block");
    n.dataset.live=kind;
    b.append(n);
    render(n);
  }
  function render(n) {
    n.replaceChildren();
    const unavailable=()=>n.append(el("small",l("Agenda unavailable","Задачи недоступны")));
    if(n.dataset.live==="today") {
      const c=deskTools.call("agenda.next");
      if(!c) return unavailable();
      const p=el("div",null,"daily-progress");
      const bar=el("div",null,"daily-bar");
      const fill=el("i"); fill.style.width=(c.total?100*c.complete/c.total:0)+"%";
      bar.append(fill);
      p.append(el("b",c.complete+"/"+c.total),bar);
      n.append(p,el("span",c.next || (c.total?l("All tasks done","Все задачи выполнены"):l("Add your first task","Добавьте первую задачу"))),
        el("small", c.goal || l("Set a goal for all desks","Задайте общую цель")));
    } else {
      const a=visorAgenda.activity();
      if(!a)return unavailable();
      const strip=el("div",null,"routine-strip");strip.setAttribute("aria-hidden","true");
      for(let i=11;i>=0;i--)strip.append(el("i",null,a.log[i]?(a.log[i].ok?"ok":"failed"):"empty"));
      n.append(el("span",a.total?a.running+"/"+a.total+l(" active rules"," правил включено"):l("Schedule a reminder","Добавьте напоминание")),strip,
        el("small",a.log.length?(a.log[0].ok?l("Last run","Последний запуск"):l("Check activity","Проверьте журнал"))+" · "+
        new Date(a.log[0].when*60000).toLocaleString(displayLocale,{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"}):
        l("No recorded runs","Запусков пока нет")));
    }
  }
  function blocks(){
    const filter=field(l("Find a block","Найти блок"),"blockSearch");
    const input=filter.querySelector("input");
    input.type="search";
    const area=el("div",null,"block-list");
    const reset=btn(l("Clear search","Очистить поиск"),()=>{input.value="";update();input.focus()});
    const update=()=>{
      const q=input.value.toLocaleLowerCase().trim();
      const list=catalog.filter(b=>[types[b.kind],b.kind,purpose(b),source[b.source]].join(" ").toLocaleLowerCase().includes(q));
      const items=list.map(b=>{
        const item=action(types[b.kind],purpose(b),b.kind,()=>addBlock(b.kind,types[b.kind]));
        item.append(el("em",source[b.source]));
        return item;
      });
      if(!items.length)items.push(el("p",l("No matching blocks","Ничего не найдено")),reset);
      area.replaceChildren(...items);
    };
    input.oninput=update;
    update();
    sheet(tr("New widget"),filter,
      btn(l("Build a custom chart","Собрать свой график"),()=>visorKit.open(),"instrument"),area);
  }
  window.visorBlocks={open:blocks, live,refresh:()=>document.querySelectorAll("[data-live]").forEach(render)};
  const key="visor.welcome.1";
  let quiet=false;
  try {quiet=localStorage.getItem(key)==="hidden"}catch{}
  function dismiss(){
    quiet=true;
    try{localStorage.setItem(key,"hidden")}catch{err()}
    strip();
  }
  function strip(){
    const n=$("welcome");
    n.hidden=quiet||state.active!==0||editing;
    if(n.hidden)return n.replaceChildren();
    const start=btn(l("Set up my desk","Настроить стол"),open,"board","welcome-main");
    const info=el("small",l("Blocks and colors","Блоки и цвета"));
    start.querySelector("span").append(info);
    const ask=btn(l("Ask Visor","Спросить"),()=>agentOpen(),"agent","welcome-ask");
    n.replaceChildren(start,ask,btn(l("Dismiss setup","Скрыть настройку"),dismiss,"close","welcome-skip",true));
  }
  const descriptions={
    daily:l("Tasks, focus sessions and reminders","Задачи, таймер и напоминания"),
    project:l("Project data, tasks and chat drafts","Данные проекта, задачи и сообщения"),
    lab:l("Phone health, gadgets and a server plan","Состояние телефона, устройства и сервер"),
    field:l("Forecast, quick notes and a counter","Прогноз, заметки и счётчик"),
  };
  const tones=[["forest","Matrix"],["dawn",tr("Visor")],["plum",tr("Ultraviolet")]];
  function open(){
    const options=visorCatalog.desks.map(p=>{
      const b=action(title(p),descriptions[p.id],p.blocks[0],()=>configure(p));
      const icons=el("div",null,"purpose-icons");
      p.blocks.forEach(k=>icons.append(icon(k,15)));b.append(icons);
      return b;
    });
    sheet(tr("Personalize"),
      el("p",l("Pick a starting point for a new desk. Your current desks stay here.","Выберите основу нового стола. Остальные столы сохранятся.")),
      ...options,
      grid(btn(l("Add one block","Добавить блок"),blocks,"plus"),btn(tr("Local assistant"),()=>agentOpen(),"agent")),
      btn(tr("Quick launch bar"),desktopSettings,"apps"),btn(tr("Logo and console"),visorIdentity.settingsView,"journal"),
      btn(l("Keep my setup","Оставить как есть"),()=>{dismiss();hide()}));
  }
  const optional=["today","focus","routines","agent","board","weather","system","note","count","hub","server","journal","gadgets"];
  function configure(p) {
    if(state.pages.length>=12)return say(tr("You already have 12 desks"));
    let name=title(p),tone=state.tone;
    for(let i=2;state.pages.some(d=>d.name===name);i++)name=title(p)+" "+i;
    const selected=new Set(p.blocks);
    const projects=feeds.filter(f=>f.id!=="hd-snapshot");
    let sourceId=projects.length===1?projects[0].id:"",pin=false;
    const baseline=JSON.stringify({state,feeds});
    let disk;
    try{disk=localStorage.getItem("visor1")}catch{return err()}
    function customize(){
      const input=field(tr("Name"),"deskName",name,"input",22);
      input.querySelector("input").oninput=e=>name=e.target.value;
      const palette=grid();
      const count=el("small");
      const update=()=>{
        count.textContent=l("BLOCKS","БЛОКИ")+" / "+String(selected.size).padStart(2,"0");
        for(const b of palette.children)b.setAttribute("aria-pressed",String(b.dataset.tone===tone));
      };
      for(const [k,text] of tones){
        const b=btn(text,()=>{tone=k;update()},null,"swatch");
        b.dataset.tone=k;palette.append(b);
      }
      const list=el("div",null,"block-choices");
      for(const k of new Set([...p.blocks,...optional])){
        const choice=btn(types[k],()=>{
          if(selected.has(k))selected.delete(k);else selected.add(k);
          choice.setAttribute("aria-pressed",String(selected.has(k)));update();
        },k);
        choice.setAttribute("aria-pressed",String(selected.has(k)));
        list.append(choice);
      }
      update();
      sheet(title(p),input,el("small",l("Color for all desks","Цвет всех столов")),palette,count,list,
        btn(l("Review desk","Проверить стол"),review,"arrow","go"),btn(tr("Back"),open));
    }
    function make(k){
      let w={type:k,title:types[k],wide:!["note","count"].includes(k),color:"dark"};
      if(k==="note")w.value=l("Tap to write","Нажмите для записи");
      if(k==="count")w.value=0;
      if(k==="board"){w.source=sourceId;w.starter=!w.source}
      return widget(w);
    }
    function review(){
      name=name.trim();
      if(!name||state.pages.some(d=>d.name===name))return say(tr("Enter a new name"));
      if(!selected.size)return say(l("Select a block first","Выберите хотя бы один блок"));
      const widgets=Array.from(selected,make);
      const n=el("div",null,"layout-preview");n.dataset.tone=tone;
      for(const w of widgets){
        const r=el("div");r.append(icon(w.type,17),el("span",w.title));
        if(w.wide)r.className="full";
        n.append(r);
      }
      const notes=[el("p",l("One new desk","Новый стол")+" · "+tones.find(t=>t[0]===tone)[1]+l(" on all desks"," на всех столах")),n];
      if(selected.has("board")){
        const label=l("Connect from the desk","Подключить со стола");
        if(projects.length){
          const picker=select(tr("Project"),"myProject",[["",label],...projects.map(f=>[f.id,f.name])],sourceId);
          picker.querySelector("select").onchange=e=>{sourceId=e.target.value};
          notes.push(picker);
        }else notes.push(el("small",l("Open Project to choose a file or try an example.","В блоке проекта выберите файл или откройте пример.")));
      }
      const pref=btn(tr("Use as start desk"),()=>{
        pin=!pin;pref.setAttribute("aria-pressed",String(pin));
      },"board","option start-choice");
      pref.setAttribute("aria-pressed",String(pin));
      notes.push(pref);
      notes.push(btn(l("Create my desk","Создать мой стол"),()=>{
        let latest;
        try{latest=localStorage.getItem("visor1")}catch{return err()}
        if(disk!==latest||baseline!==JSON.stringify({state,feeds}))return say(l("Workspace changed. Reopen setup.","Столы изменились. Откройте настройку заново."));
        const before=state;
        state={...state,active:state.pages.length,tone,pages:[...state.pages,{name,widgets:Array.from(selected,make)}]};
        if(pin)state.start=name;
        if(!save()){state=before;return}
        editing=false;dismiss();hide();draw();$("scroll").scrollTop=0;
        document.dispatchEvent(new Event("visor:desk"));
        say(l("Desk created. Tap a block to start.","Стол создан. Нажмите на блок."));
      },"plus","go"),btn(tr("Back"),customize));
      sheet(name,...notes);
    }
    customize();
  }
  window.visorStart={open,strip};
})();
