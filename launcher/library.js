// Device-only draft. A preview never changes a desk until panelImport confirms it.
const visorKit = (() => {
  const {components, templates} = visorCatalog;
  const text = (en, ru) => language === "ru" ? ru : en;
  const stack = () => el("div", null, "kit-stack");
  const pair = (...buttons) => {
    const row = el("div", null, "kit-pair");
    row.append(...buttons);
    return row;
  };
  const button = (label, action) => btn(label, action, null, "go");
  const catalog = () => templates.map(({id, title, description}) => ({id, title, description}));
  function card(name, detail, item, fn) {
    const n = btn(name, fn, null, "kit-scope");
    n.replaceChildren(el("strong", name), el("small", detail), instrumentChart(item));
    return n;
  }
  function open() {
    const page = stack();
    page.append(button(text("New dashboard","Новая панель"), () => compose({title:"",widgets:[]})),
      el("small", text("Templates use sample values. Tap to inspect and edit.","Шаблоны содержат примеры. Нажмите для редактирования.")));
    for (const t of templates) page.append(card(t.title, t.description, t.widgets[0], () => build(t.id)));
    sheet(text("Dashboard library","Библиотека панелей"), page);
  }
  function build(id) {
    const t = templates.find(t => t.id === id);
    if (!t) return false;
    compose({title:t.title+" · Demo", widgets:t.widgets.map(panelData)}, true);
    return true;
  }
  function compose(draft, demo = false) {
    const back = () => compose(draft, demo);
    const page = stack(), title = field(text("Panel name","Имя панели"), "kitName", draft.title);
    const input = title.querySelector("input");
    input.oninput = () => draft.title = input.value;
    page.append(title, el("small", demo
      ? text("Sample data. Keep Demo in the name while using examples.","Учебные данные. Оставьте Demo в названии, пока используете примеры.")
      : text("Tap a widget to edit its data.","Нажмите на виджет, чтобы изменить данные.")));
    const validate = () => {
      if (!draft.title.trim()) {input.focus();say(text("Name this dashboard","Введите название панели"));return false;}
      if (!draft.widgets.length) {say(text("Add a widget first","Добавьте виджет"));return false;}
      return true;
    };
    if (draft.widgets.length) {
      page.append(button(text("Review dashboard","Проверить панель"), () => {
        if (validate()) panelImport(draft, back);
      }),btn(text("Export panel JSON","Экспорт JSON"), () => {
        if (!validate()) return;
        const raw = JSON.stringify(draft);
        if (new Blob([raw]).size > 65536) return say(text("Reduce the panel to 64 KB","Уменьшите панель до 64 КБ"));
        if (bridge) return bridge.exportPanel ? bridge.exportPanel(raw) : bridge.exportLayout(raw);
        const a = el("a");
        a.download = "visor-panel.json";
        a.href = URL.createObjectURL(new Blob([raw], {type:"application/json"}));
        a.click();setTimeout(() => URL.revokeObjectURL(a.href),3000);
      },"export"));
    }
    if (draft.widgets.length < 12)
      page.append(btn(text("Add instrument","Добавить прибор"), () => {
        const choices = stack();
        for (const c of components) choices.append(card(c.title, c.purpose,
          {kind:c.kind,...c.example}, () => editor(draft, -1, {kind:c.kind,title:"",values:[]}, back)));
        choices.append(btn(tr("Back"), back));
        sheet(text("Choose instrument","Выберите прибор"),choices);
      }, "plus"));
    draft.widgets.forEach((v,i) => page.append(card(v.title,
      (i+1)+" / "+draft.widgets.length+" · "+v.kind.toUpperCase()+" · "+v.values.length+" × "+(v.unit||"#"),
      v, () => editor(draft,i,v,back))));
    if (draft.widgets.length) page.append(el("small",text("The same panel name and position update an existing widget. Omitted widgets stay on the desk.","Совпадение имени панели и позиции обновляет виджет. Пропущенные виджеты сохраняются.")));
    page.append(btn(text("Back to library","К библиотеке"),open));
    sheet(text("Build dashboard","Сборка панели"),page);
  }
  function editor(draft, index, v, back) {
    const page = stack(), c = components.find(c => c.kind === v.kind);
    const preview = el("div", null, "kit-scope"), problem = el("div", null, "kit-problem");
    problem.setAttribute("role","status");
    function add(label, value, max, placeholder) {
      const row = field(label,"kit"+page.children.length,value,"input",max);
      const input = row.querySelector("input");input.placeholder = placeholder || "";
      page.append(row);
      return input;
    }
    page.append(el("small", c.purpose+" · "+(c.min===c.max?c.min:c.min+"…"+c.max)),preview);
    const name=add(tr("Name"),v.title,48,c.example.title);
    const values=add(text("Values, comma separated","Значения через запятую"),v.values.join(", "),1500,c.example.values.join(", "));
    const unit=add(text("Unit","Единица"),v.unit||"",10,c.example.unit);
    const labels=add(text("Labels, one per line","Метки по одной в строке"),"",1152);
    const entries = el("textarea");
    entries.maxLength=1152; entries.rows=3;entries.value=(v.labels||[]).join("\n");entries.id=labels.id;labels.replaceWith(entries);
    const low=v.kind==="trend" && add(text("Lower bounds","Нижние границы"),(v.low||[]).join(", "),1500);
    const max=v.kind!=="ring" && add(text("Scale limit","Максимум"),v.max??"",30,c.kind==="gauge"?"100":"");
    page.append(problem);
    function parse(raw) {
      return raw.split(",").map(token=>{
        if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(token.trim())) throw Error("value");
        return Number(token);
      });
    }
    function read() {
      const data = {kind:v.kind, title:name.value, values:parse(values.value)};
      if (unit.value.trim()) data.unit=unit.value;
      if (entries.value.trim()) data.labels=entries.value.trim().split("\n");
      if (low && low.value.trim()) data.low=parse(low.value);
      if (max && max.value.trim()) data.max=Number(max.value);
      return panelData(data);
    }
    function render(report=true) {
      preview.replaceChildren();
      try {
        const item=read();
        problem.textContent="";
        preview.append(instrumentChart(item));
        return item;
      } catch {
        preview.append(el("small",text("Waiting for valid data","Ожидание данных")));
        if (report) problem.textContent=text("Check the name, range and number of labels. Use decimal points.","Проверьте имя, диапазон и число меток. Используйте десятичную точку.");
      }
    }
    render(false);
    page.oninput=()=>render();
    page.append(button(tr("Save"),()=>{
      const item=render();if (!item)return;
      if(index<0)draft.widgets.push(item);else draft.widgets[index]=item;
      back();
    }));
    if(index>=0)page.append(pair(btn(tr("Cancel"),back),btn(tr("Remove"),()=>{draft.widgets.splice(index,1);back();})));
    else page.append(btn(tr("Cancel"),back));
    sheet(c.title,page);
  }
  return Object.freeze({open,build,catalog,review:compose});
})();
