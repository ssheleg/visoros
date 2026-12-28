// HomeDroid v2.1.1 public module facts, independently presented. Estimates in decimal MB.
// Null sizes have no fixed cost. No setup commands, credentials or URLs in a plan.
const hdModules = [
 ["files","Файлы и SFTP",null,0,"Передача файлов между устройствами"],
 ["caddy","Caddy",null,0,"Локальный сайт"],
 ["syncthing","Syncthing",35,0,"Синхронизация папок"],
 ["mosquitto","Mosquitto",15,0,"MQTT для датчиков"],
 ["homeassistant","Home Assistant",900,1,"Core без USB, Bluetooth и дополнений OS"],
 ["node-red","Node-RED",120,1,"Сценарии автоматизации"],
 ["immich","Immich",1600,1,"Резервные копии фото без распознавания лиц"],
 ["jellyfin","Jellyfin",420,1,"Видеотека · желательно 2 ГБ свободного места"],
 ["navidrome","Navidrome",215,0,"Музыкальная библиотека"],
 ["audiobookshelf","Audiobookshelf",430,1,"Книги и подкасты"],
 ["aria2","aria2",5,0,"Очередь загрузок"],
 ["qbittorrent","qBittorrent",60,0,"Торренты и медиатека"],
 ["llama","llama.cpp",null,1,"Локальная модель GGUF · Android 10+"],
 ["opencode","OpenCode",400,1,"Помощник для кода"],
 ["n8n","n8n",1500,1,"Рабочие процессы"],
 ["adguard","AdGuard Home",40,0,"Локальный DNS"],
 ["vaultwarden","Vaultwarden",200,0,"Хранилище паролей"],
 ["stalwart","Stalwart",230,0,"Почта"],
 ["minecraft","Minecraft",350,1,"Сервер Paper"],
 ["filex","FileX",230,1,"Файловый обмен"],
 ["romm","RomM",1100,1,"Каталог игр"],
 ["fireshare","Fireshare",550,1,"Обмен видео"],
 ["opentubex-sync","OpenTubeX Sync",90,1,"Синхронизация OpenTubeX"],
 ["ytptube","YTPTube",1200,1,"Архив видео"],
 ["brightbean","BrightBean",450,1,"Планирование публикаций"],
 ["prowlarr","Prowlarr",230,0,"Индексаторы"],
 ["radarr","Radarr",250,0,"Каталог фильмов"],
 ["sonarr","Sonarr",260,1,"Каталог сериалов"],
 ["seerr","Seerr",400,1,"Запросы к медиатеке"],
 ["holyarrs","HolyArrs",60,0,"Управление медиатекой"]
];
// Approximate working ranges from upstream's published sizing table, not a reservation.
const hdRam={files:[10,10],caddy:[40,60],syncthing:[40,150],mosquitto:[5,15],
 homeassistant:[300,500],"node-red":[110,150],immich:[800,1500],jellyfin:[200,450],
 navidrome:[45,60],audiobookshelf:[115,125],aria2:[10,30],qbittorrent:[40,150],
 opencode:[340,600],n8n:[400,650],adguard:[40,100],vaultwarden:[30,90],stalwart:[80,200],
 filex:[70,200],romm:[450,800],fireshare:[200,400],"opentubex-sync":[20,40],ytptube:[135,400],
 brightbean:[220,450],prowlarr:[150,200],radarr:[180,300],sonarr:[180,300],seerr:[190,300],holyarrs:[90,200]};
function hdBudget(all,s){
 const low=all.reduce((a,x)=>a+(hdRam[x[0]]?.[0]||0),75);
 const high=all.reduce((a,x)=>a+(hdRam[x[0]]?.[1]||0),75);
 const unknown=all.filter(x=>!hdRam[x[0]]).map(x=>x[1]);
 return "ОЗУ ≈ "+low+"…"+high+" МБ"+(unknown.length?" + "+unknown.join(", "):"")+
  (s.available!==null&&high*1e6>s.available?" · Мало свободной памяти":"");
}
function hdSnapshot(){
 const source=feeds.find(f=>f.id==="hd-snapshot");
 if(!source)return null;
 const n=el("div",null,"hd-rack");
 n.append(el("small","Снимок HomeDroid · "+stamp(source)));
 const get=id=>source.metrics.find(m=>m.id===id)?.value;
 if(get("server")===0||get("server")===1)n.append(el("div",get("server")?"Сервер был включён":"Сервер был выключен"));
 if(Number.isInteger(get("running"))&&Number.isInteger(get("total")))n.append(el("div","Службы · "+get("running")+" / "+get("total")));
 for(const [key,name] of [["ram","ОЗУ"],["storage","Диск"],["battery","Заряд"]]){
   const value=get(key);if(!Number.isFinite(value)||value<0||value>100)continue;
   const row=el("div",null,"hd-meter"),meter=el("progress");
   meter.max=100;meter.value=value;meter.setAttribute("aria-label",name);
   row.append(el("span",name),meter,el("span",value+"%"));n.append(row);
 }
 return n;
}
const hdKey="visor.server.plan.1";
function hdRead(host) {
 let d={state:"preview"};
 if(host)try{d=JSON.parse(host.serverInfo());if(!d||typeof d!=="object")throw Error()}catch{d={state:"unknown"}}
 const arch=["arm64-v8a","x86_64","armeabi-v7a"].includes(d.abi)?d.abi:null;
 let t={};
 try{t=JSON.parse(host.telemetry())||{}}catch{}
 const ok=n=>Number.isSafeInteger(n)&&n>=0;
 const allow=x=>!host||!!arch&&(!x[3]||arch!=="armeabi-v7a")&&(x[0]!=="llama"||d.api>=29);
 let saved=[];
 try{const ids=JSON.parse(localStorage.getItem(hdKey));if(Array.isArray(ids))saved=ids}catch{}
 const chosen=hdModules.filter(x=>saved.includes(x[0])&&allow(x));
 const ram=ok(t.ramTotal)?t.ramTotal:null, disk=ok(t.diskFree)?t.diskFree:null;
 const lite=arch==="armeabi-v7a"||ram!==null&&ram<3*1024**3;
 const status=({preview:"Предпросмотр · Android нужен для запуска",verified:"HomeDroid установлен",missing:"HomeDroid не установлен",untrusted:"Другая подпись HomeDroid"})[d.state]||"Статус приложения неизвестен";
 const available=ram!==null&&ok(t.ramUsed)&&t.ramUsed<=ram?ram-t.ramUsed:null;
 return {d,arch,allow,chosen,ram,disk,lite,status,available};
}
function hdSummary(s){
 const node=el("div",null,"hd-rack");
 const head=el("div",null,"hd-head");
 head.append(el("b",s.arch?(s.lite?"LITE":"SERVER"):"LAB"),el("span",s.arch||"ANDROID"));
 node.append(head,el("div",s.status+(s.d.state==="verified"&&/^[0-9.]{1,14}$/.test(s.d.version)?" · "+s.d.version:""),"hd-state"));
 const info=el("small",s.chosen.length?"В плане · "+s.chosen.map(x=>x[1]).join(" / "):"Подобрать модули для телефона");
 node.append(info);
 if(s.chosen.length)node.append(el("small",hdBudget(s.chosen,s)));
 return node;
}
function serverCard(tile){tile.append(hdSummary(hdRead(bridge)));const snap=hdSnapshot();if(snap)tile.append(snap)}
function hdPlanner(host){
 const s=hdRead(host), box=el("div",null,"hd-list"), estimate=el("p");estimate.id="hdEstimate";
 const options=[];
 const selected=()=>options.filter(v=>v.input.checked&&!v.input.disabled).map(v=>v.x);
 const update=()=>{
   const all=selected(),mb=all.reduce((a,x)=>a+(x[2]||0),0);
   estimate.textContent="Выбрано "+all.length+" · "+(mb?"≈ "+mb+" МБ":"размер уточняется")+
    (s.disk!==null&&mb*1e6>s.disk?" · Недостаточно места":"")+(all.length?" · "+hdBudget(all,s):"");
 };
 for(const x of hdModules){
   const row=el("label");row.dataset.module=x[0];
   const input=el("input");input.type="checkbox";input.checked=s.chosen.includes(x);
   input.disabled=!s.allow(x);input.onchange=update;
   const body=el("span",x[1]);body.append(el("small",x[4]));
   row.append(input,body,el("small",input.disabled?(s.arch?"64 бит":"Нужна ABI"):x[2]?x[2]+" МБ":""));
   options.push({x,input});box.append(row);
 }
 const preset=(title,ids)=>btn(title,()=>{for(const {x,input} of options)input.checked=!input.disabled&&ids.includes(x[0]);update()},"server");
 update();
 sheet("План сервера",el("small","HomeDroid 2.1.1 · Без учёта Linux, моделей и ваших файлов. Сохранение не устанавливает модули."),
   preset("Файлы и сайт",["files","caddy","syncthing"]),
   preset("Датчики и дом",["mosquitto","homeassistant","node-red"]),
   preset("Медиатека",["navidrome","jellyfin","immich"]),
   box,estimate,btn("Сохранить план",()=>{
     try{localStorage.setItem(hdKey,JSON.stringify(selected().map(x=>x[0])))}catch{return say("На устройстве не удалось сохранить план")}
     draw();serverOpen(host)
   },"edit","go"),btn("Назад",()=>serverOpen(host),"prev"));
}
function serverOpen(host=bridge){
 const s=hdRead(host),d=s.d, rows=[hdSummary(s)];
 const act=(title,id)=>btn(title,()=>{try{host.serverAction(id)}catch{say("Действие недоступно")}},"server");
 if(d.state==="verified"){
   rows.push(act("Открыть HomeDroid",0));
   for(const [key,i,name] of [["status",1,"статус"],["clock",2,"часы"]]){
     if(!["ready","bound"].includes(d[key])){rows.push(el("small","Виджет недоступен · "+name));continue}
     const bound=d[key]==="bound";
     rows.push(act((bound?"Открыть ":"Подключить ")+name,i));
     if(bound)rows.push(btn("Убрать "+name,()=>{
       sheet("Убрать виджет?",el("p","Сервер продолжит работать. Вы сможете подключить виджет снова."),
        btn("Убрать",()=>{host.serverAction(i+2);hide()},"close"),btn("Отмена",()=>serverOpen(host),"prev"))
     },"close"));
   }
   rows.push(el("small","Состояние служб показывает виджет HomeDroid. Обновление может занять время."));
 }else if(d.state==="missing"||d.state==="untrusted"){
   rows.push(el("p",d.state==="missing"?"Для этого телефона выберите APK "+(s.arch||"после проверки архитектуры")+".":"Подпись отличается от релиза 2.1.1. Подключение виджетов недоступно."),
   act("Релиз на GitHub",5));
 }
 if(d.heat>=3)rows.push(el("p","Телефон нагрелся. Отложите запуск тяжёлых служб."));
 if(d.saving===true)rows.push(el("small","Энергосбережение может останавливать сервер."));
 if(d.state==="verified"&&d.version!=="2.1.1")rows.push(el("small","Каталог для 2.1.1 может отличаться от установленной версии."));
 if(s.lite)rows.push(el("small","Начните с одной службы. Проверьте нагрев и работу после выключения экрана."));
 rows[0].id="hdPlan";
 const snapshot=hdSnapshot();if(snapshot)rows.push(snapshot);
 rows.push(btn("Подобрать модули",()=>hdPlanner(host),"apps","go"),
  btn("Порядок запуска",()=>sheet("Первый запуск",
   el("p","1. Откройте HomeDroid. Задайте пароль панели на телефоне. Оставьте удалённый доступ выключенным."),
   el("p","2. Откройте Modules. Устанавливайте выбранные службы по одной. Сразу создайте учётную запись администратора каждой службы."),
   el("p","3. Проверьте панель и восстановление пробного файла. Затем при необходимости настройте Tailscale или Cloudflare Tunnel в HomeDroid."),
   el("p","4. Вернитесь в Visor и подключите виджет статуса. Для панели используйте адрес, показанный в HomeDroid."),
   btn("Назад",()=>serverOpen(host),"prev")),"journal"),
  btn("Снимок с другого телефона",()=>sheet("Снимок сервера",el("p","Выберите файл Visor, который собрал адаптер HomeDroid. Снимок показывает состояние на момент выгрузки."),btn("Выбрать снимок",()=>pick("server"),"import"),btn("Источники и обновления",sources,"refresh"),btn("Назад",()=>serverOpen(host),"prev")),"import"),
  btn("Обновить",()=>serverOpen(host),"refresh"));
 sheet("Домашний сервер",...rows);
}
