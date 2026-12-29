window.visorExtra = (() => {
  const l = (en,ru) => language === "ru" ? ru : en;
  const zones = ["Europe/London","America/New_York","Asia/Tokyo","Europe/Warsaw","Europe/Berlin",
    "Europe/Kyiv","Europe/Paris","Europe/Moscow","America/Chicago","America/Los_Angeles",
    "America/Sao_Paulo","Asia/Dubai","Asia/Kolkata","Asia/Singapore","Asia/Shanghai",
    "Asia/Seoul","Australia/Sydney","Pacific/Auckland","Africa/Cairo","UTC",
    "America/Toronto","America/Mexico_City","America/Vancouver","America/Denver","America/Bogota",
    "Europe/Lisbon","Europe/Istanbul","Europe/Madrid","Europe/Rome","Europe/Amsterdam","Europe/Minsk",
    "Asia/Bangkok","Asia/Hong_Kong","Asia/Jakarta","Asia/Yerevan","Asia/Tbilisi","Asia/Taipei",
    "Africa/Nairobi","Africa/Johannesburg","Africa/Lagos","Pacific/Honolulu","Australia/Perth"]
    .filter(timeZone=>{try { new Intl.DateTimeFormat("en",{timeZone}); return true; } catch { return false; }});
  const city = z => z.split("/").pop().replaceAll("_"," ");
  const day = 86400000;
  const today = (d = new Date()) => Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()) / day;
  const monday = n => n - (n+3)%7;
  const iso = n => new Date(n*day).toISOString().slice(0,10);
  const names = l("Mon Tue Wed Thu Fri Sat Sun","Пн Вт Ср Чт Пт Сб Вс").split(" ");
  const defaults = k => k === "clocks" ? zones.slice(0,3) : k === "habit"
    ? {title:l("Walk","Прогулка"),week:monday(today()),checks:0} : null;
  const key = k => "visor.extra.1."+k;
  const validDay = n => Number.isInteger(n) && n >= 0 && n <= 2932896;
  function read(k) {
    let raw;
    try {
      raw = localStorage.getItem(key(k));
      if (raw === null) return {raw,data:defaults(k)};
      const d = JSON.parse(raw);
      if (k === "clocks" ? Array.isArray(d) && d.length===3 && d.every(z=>zones.includes(z)) && new Set(d).size===3 :
        typeof d.title==="string" && d.title.trim() && d.title.length<=32 &&
        (k==="habit" ? validDay(d.week) && Number.isInteger(d.checks) && d.checks>=0 && d.checks<128 :
          validDay(d.start) && validDay(d.end) && d.end>=d.start)) {
        if (k==="habit" && d.week!==monday(today())) return {raw,data:{...defaults(k),title:d.title}};
        return {raw,data:d};
      }
      return {raw,error:true};
    } catch { return {raw,error:true}; }
  }
  function rail(value) {
    const n=el("div",null,"x-rail"), bar=el("div");
    bar.style.width=Math.max(0,Math.min(100,value*100))+"%";
    n.append(bar);
    return n;
  }
  function paint(node,k,{data:d,error}) {
    node.replaceChildren();
    if (error) return node.append(l("Storage error","Ошибка хранения"));
    if (k==="clocks") {
      const now = new Date();
      for (const zone of d) {
        const parts = new Intl.DateTimeFormat("en-GB",{timeZone:zone,year:"numeric",month:"2-digit",
          day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now);
        const get = name => parts.find(x=>x.type===name).value;
        const delta = Date.UTC(+get("year"),get("month")-1,+get("day"))/day-today(now);
        const row = el("div",null,"x-row");
        row.append(el("span",city(zone)),el("b",get("hour")+":"+get("minute")));
        if (delta) row.append(el("small",(delta>0?"+":"")+delta+l("d","д")));
        node.append(row,rail((get("hour")*60+Number(get("minute")))/1440));
      }
      return;
    }
    if (!d) return node.append(l("Choose a date","Выберите дату"));
    node.append(el("strong",d.title));
    if (k==="countdown") {
      const left = d.end-today();
      node.append(el("b",left===0?tr("Today"):Math.abs(left)+(left>0?l(" d left"," дн. осталось"):l(" d ago"," дн. назад")),"x-count"),
        el("span",iso(d.end)),rail(left<=0?1:1-left/Math.max(1,d.end-d.start)));
      return;
    }
    const week=el("div",null,"x-week");
    names.forEach((name,i)=>{
      const checked=d.checks>>i&1;
      const mark=el("span",checked?"✓":name[0],(checked?"x-ok ":"")+(d.week+i===today()?"x-now":""));
      mark.setAttribute("aria-label",name+(checked?l(" done"," готово"):""));
      week.append(mark);
    });
    node.append(week,el("b",d.checks.toString(2).replaceAll("0","").length+l(" / 7 days"," / 7 дней")));
  }
  let serial=0, wake, queued=false;
  function refresh() {
    clearTimeout(wake);
    if (document.hidden) return;
    const nodes=document.querySelectorAll("[data-extra]");
    const data={};
    for (const n of nodes) {
      const k=n.dataset.extra;
      paint(n,k,data[k] ||= read(k));
    }
    if (nodes.length) wake=setTimeout(refresh,60010-Date.now()%60000);
  }
  function card(node,k) {
    const n=el("div",null,"x-read");
    n.dataset.extra=k;
    n.id="extra"+ ++serial;
    node.setAttribute("aria-describedby",n.id);
    node.append(n);
    if (!queued) queueMicrotask(()=>{ queued=false; refresh(); });
    queued=true;
  }
  function open(k) {
    const {raw,data,error}=read(k);
    const title=types[k];
    if (error) return sheet(title,el("p",l("Cannot read saved data.","Данные недоступны.")),
      btn(l("Reset this widget","Сбросить виджет"),()=>{
        try {
          if (localStorage.getItem(key(k))===raw) localStorage.removeItem(key(k));
          refresh(); open(k);
        } catch { say(tr("Could not save")); }
      }));
    const nodes=[el("p",l("Shared across all desks on this device.","Общий виджет для всех столов устройства."))];
    if (k==="clocks") {
      data.forEach((z,i)=>nodes.push(select(l("City ","Город ")+(i+1),"xCity"+i,zones.map(t=>[t,city(t)]).sort((a,b)=>a[1].localeCompare(b[1])),z)));
    } else {
      nodes.push(field(l("Name","Название"),"xName",data?.title||"","input",32));
      if (k==="countdown") {
        const n=field(l("Target date","Дата"),"xDay");
        const input=n.querySelector("input");
        input.type="date"; input.min=iso(today()); input.max="9999-12-31";
        input.value=iso(data?.end ?? today()+7);
        nodes.push(n);
      } else {
        const group=el("div",null,"x-days");
        const render=()=>Array.from(group.children).forEach((b,i)=>b.setAttribute("aria-pressed",String(Boolean(data.checks>>i&1))));
        names.forEach((name,i)=>{
          const b=btn(name,()=>{data.checks^=1<<i;render();},null,"x-day");
          b.disabled=data.week+i>today();
          if (data.week+i===today()) b.setAttribute("aria-current","date");
          group.append(b);
        });
        render();
        nodes.push(el("p",l("Mark completed days. Resets on Monday.","Отметьте дни. Сброс по понедельникам.")),group);
      }
    }
    sheet(title,...nodes,btn(tr("Save"),()=>{
      let next;
      if (k==="clocks") {
        next=data.map((_,i)=>$("xCity"+i).value);
        if (new Set(next).size<3) return say(l("Choose three different cities","Выберите три разных города"));
      } else {
        const name=$("xName").value.trim();
        if (!name) return say(l("Enter a name","Введите название"));
        if (k==="countdown") {
          const end=Date.parse($("xDay").value)/day;
          if (!validDay(end)||end<today()) return say(l("Choose today or a later date","Выберите сегодня или позже"));
          next={title:name,start:data?.end===end?data.start:today(),end};
        } else next={...data,title:name};
      }
      try {
        if (raw!==localStorage.getItem(key(k)) || (k==="habit" && data.week!==monday(today()))) {
          open(k);
          return say(l("Data changed. Review and try again.","Данные изменились. Проверьте и повторите."));
        }
        localStorage.setItem(key(k),JSON.stringify(next));
      } catch { return say(tr("Could not save")); }
      hide(); refresh();
    }));
  }
  addEventListener("storage",refresh);
  document.addEventListener("visibilitychange",refresh);
  return {card,open};
})();
