// Opening a draft is not delivery. The authorized messaging client owns confirmation.
const hubName=ownerPack.hub||"Проекты";
function hubCard(b){
 b.append(el("div",hubName+" CEO","hub-name"),
 el("small",ownerPack.handle?"Открыть чат в Telegram":"Канал связи не настроен"));
}
function hubOpen(){
 const rows=[el("p","Статусы на столе обновляются из выбранного файла. Актуальный статус можно запросить в чате.")];
 if(ownerPack.handle){
  rows.push(el("div","@"+ownerPack.handle,"hub-contact"));
  if(bridge?.ceoAvailable&&!bridge.ceoAvailable())rows.push(el("p","На этом устройстве нет поддерживаемого Telegram. Черновики можно подготовить здесь."));

  function openDraft(text){
   if(!bridge?.ceoDraft)return say("Чат доступен через клиент Telegram на Android");
   bridge.ceoDraft(ownerPack.handle,text);
  }
  rows.push(btn("Открыть чат",()=>openDraft(""),"inbox","go"));
  for(const [label,prompt] of [["Запросить статус","Какой сейчас статус проекта VisorOS? Что готово, что мешает и какой следующий шаг?"],["Поставить задачу","Добавь в проект VisorOS задачу: "],["Задать вопрос",""]]){
   rows.push(btn(label,()=>sheet(label,field("Текст для CEO","ceoText",prompt,"textarea",600),
    el("p","Проверьте текст и аккаунт. Отправка происходит только в Telegram. Подтверждение задачи ожидайте в том же чате."),
    btn("Открыть черновик",()=>{
      let v=$("ceoText").value.trim();
      if(!v||v===prompt.trim()&&label==="Поставить задачу")return say("Дополните текст");
      openDraft(v);
    },"arrow","go"),btn("Назад",hubOpen))));
  }
 }else rows.push(el("p","В этой сборке нет привязки к каналу CEO."));
 for(const f of feeds)rows.push(btn(f.name+" · "+stamp(f),()=>sheet(f.name,el("p","Снимок "+stamp(f)),...f.metrics.map(m=>el("div",m.label+" · "+metric(m),"option")),btn("Назад",hubOpen)),"chart"));
 rows.push(btn("Источники проектов",sources,"board"));
 sheet(hubName+" CEO",...rows);
}
