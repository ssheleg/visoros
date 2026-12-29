// The native client knows one loopback endpoint. No automated discovery or execution.
window.visorModels=(()=>{
  const l=(en,ru)=>language==="ru"?ru:en;
  const title=l("Models and clients","Модели и клиенты"), starter="qwen3:0.6b", key="visor.model.1";
  const line=t=>el("p",t), primary=(t,f)=>btn(t,f,"agent","go");
  const capable=()=>typeof bridge?.modelRequest==="function";
  let pending=null, serial=Math.floor(Math.random()*1e8);
  const selected=()=>{try{return localStorage.getItem(key)||""}catch{return ""}};
  function cancel(){
    if(!pending)return;
    const id=pending.id;
    pending=null;
    try{bridge.modelCancel(id)}catch{}
  }
  function receive(id,r){
    if(!pending||pending.id!==id)return;
    const {finish,marker,retry}=pending;
    pending=null;
    if(!marker.isConnected||$("overlay").hidden)return;
    if(!r||r.error){
      const reason={
        offline:l("Ollama is offline. Start your runtime and check the connection.","Ollama недоступна. Запустите сервис и проверьте соединение."),
        unsupported:l("Choose a local chat model from the list.","Выберите локальную модель для чата."),
        timeout:l("Time limit reached. Check the runtime before trying again.","Время вышло. Проверьте сервис перед повтором."),
        busy:l("The runtime is busy. Try again shortly.","Сервис занят. Повторите чуть позже.")
      }[r?.error]||l("Request failed. Check Ollama and choose a compatible chat model.","Ошибка запроса. Проверьте Ollama и выберите совместимую модель.");
      return sheet("Ollama",line(reason),btn(l("Go back","Назад"),retry),button(),btn(tr("Local assistant"),()=>agentOpen(),"agent"));
    }
    finish(r);
  }
  function request(op,model,text,finish,retry){
    const marker=el("div",({tags:l("Reading models","Список моделей"),chat:l("Generating reply","Подготовка ответа"),pull:l("Downloading on the host","Загрузка на хосте")})[op],"model-busy");
    marker.setAttribute("role","status");
    sheet("Ollama",marker,el("small",model||"127.0.0.1:11434"),btn(tr("Cancel"),()=>{cancel();retry()}));
    const id=++serial;
    pending={id,marker,finish,retry};
    try{bridge.modelRequest(id,op,model,text)}catch{receive(id,{error:"offline"})}
  }
  function design(model){
    const choices=["clocks","countdown","habit","today","focus","routines","agent","board","weather","system","note","count","hub","server","journal","gadgets"];
    const input=field(l("What should your desk help with?","Для чего нужен стол?"),"brief","","textarea",480);
    const review=()=>{
      const brief=$("brief").value.trim();
      if(!brief)return say(l("Describe your goal","Опишите цель"));
      const prompt="Design a phone desk. Pick 2 to 5 widget IDs from "+choices.join(", ")+". Output only a comma-separated list of IDs. Goal: "+brief;
      request("chat",model,prompt,({answer})=>{
        const words=answer.toLowerCase().match(/[a-z]+/g)||[];
        const ids=[...new Set(words.filter(w=>choices.includes(w)))].slice(0,5);
        if(!ids.length)return sheet(title,line(l("No matching blocks. Choose a starting point.","Подходящих блоков нет. Выберите набор.")),btn(tr("Personalize"),visorStart.open));
        visorStart.configure({id:"suggested",title:"Suggested desk",blocks:ids});
      },()=>design(model));
    };
    sheet(l("Design a desk","Собрать стол"),input,primary(l("Suggest blocks","Предложить блоки"),review),
      line(l("Only your goal and a list of block types go to the model. Review the selection and colors before creating the desk.","Модель получит цель и список типов блоков. Проверьте блоки и цвета перед созданием стола.")),btn(tr("Back"),()=>ask(model)));
  }
  function ask(model,draft="",answer=""){
    const input=field(l("Question","Вопрос"),"modelText",answer?"":draft,"textarea",4096);
    input.querySelector("textarea").autocomplete="off";
    const nodes=[el("small","OLLAMA / "+model)];
    if(answer){
      const out=el("p",answer,"model-answer");
      out.setAttribute("role","status");
      nodes.push(el("small",draft),out);
    }
    nodes.push(input,primary(l("Ask model","Спросить модель"),()=>{
      const text=$("modelText").value.trim();
      if(!text)return say(l("Enter a question","Введите вопрос"));
      request("chat",model,text,r=>ask(model,text,r.answer),()=>ask(model,text,answer));
    }),el("small",l("Each question stands alone. Only this text goes to your runtime. Keep private details out.","В сервис уйдёт только этот вопрос, без истории. Не вводите личные данные.")),
    btn(l("Design a desk","Собрать стол"),()=>design(model),"board"),
    btn(l("Change model","Сменить модель"),list,"apps"),btn(tr("Local assistant"),()=>agentOpen(),"agent"));
    sheet(l("Model chat","Чат с моделью"),...nodes);
  }
  function choose(model){
    try{localStorage.setItem(key,model)}catch{return say(tr("Settings not saved. Check free space"))}
    ask(model);
  }
  function download(){
    sheet(starter,line(l("Download about 0.5 GB to the connected Ollama host? Its network and storage will be used. Stopping here may leave files on that host.","Скачать около 0,5 ГБ на хост Ollama? Загрузка использует его сеть и память. После отмены могут остаться файлы.")),
      primary(l("Download Qwen3","Скачать Qwen3"),()=>request("pull",starter,"",()=>list(),list)),
      btn(tr("Cancel"),list));
  }
  function list(){
    request("tags","","",({models})=>{
      const nodes=[el("small",l("Installed on the host","Установлено на хосте")+" / "+models.length)];
      for(const m of models){
        const b=btn(m.name,()=>choose(m.name),"agent");
        b.querySelector("span").append(el("small"," · "+Math.ceil(m.size/1e6)+" MB"));
        b.setAttribute("aria-pressed",String(m.name===selected()));
        nodes.push(b);
      }
      if(!models.some(m=>m.name===starter))nodes.push(btn(l("Get Qwen3 0.6B","Загрузить Qwen3 0.6B"),download,"plus"));
      nodes.push(line(l("Choose a chat model. Embedding models cannot answer questions.","Выберите модель для чата. Модели эмбеддингов не отвечают на вопросы.")),button());
      sheet("Ollama",...nodes);
    },open);
  }
  function open(){
    const nodes=[el("small",l("01 / Offline controls","01 / Локальные команды")),btn(tr("Local assistant"),()=>agentOpen(),"agent"),
      el("small",l("02 / Open weights","02 / Открытые веса")),
      line(l("Run Ollama on this phone or connect a trusted companion on 127.0.0.1:11434. You can download Qwen3 there or use an installed chat model.","Запустите Ollama на телефоне или подключите свой хост на 127.0.0.1:11434. Загрузите Qwen3 или выберите установленную модель."))];
    if(capable()){
      const model=selected();
      if(model)nodes.push(primary(l("Ask ","Спросить ")+model,()=>ask(model)));
      nodes.push(btn(l("Check Ollama","Проверить Ollama"),list,"system"));
    }else nodes.push(line(l("Open the Android app to connect to Ollama.","Для подключения Ollama откройте приложение Android.")));
    nodes.push(el("small",l("03 / External agent","03 / Другой агент")),
      line(l("Choose a client and provider. Sign in and set the matching model in that app.","Выберите клиент и провайдера. Войдите и задайте ту же модель в клиенте.")),
      btn(tr("Choose agent"),runtimeOpen,"apps"));
    sheet(title,...nodes);
  }
  function button(){return btn(title,open,"agent")}
  return {open,button,cancel,receive,selected};
})();
