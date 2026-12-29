// Explicit device preference. Browser and system locales never set the default.
const languageKey = "visor.language.1";
const language = (() => {
  try { return localStorage.getItem(languageKey) === "ru" ? "ru" : "en"; }
  catch { return "en"; }
})();
const displayLocale = language === "ru" ? "ru-RU" : "en-US";
const tr = (label) => language === "ru" && Object.prototype.hasOwnProperty.call(russian, label)
  ? russian[label] : label;
document.documentElement.lang = language;
window.Visor?.setLanguage?.(language);

function chooseLanguage() {
  const change = (next) => {
    if (language === next) return settings();
    try { localStorage.setItem(languageKey, next); }
    catch { return say(tr("Could not save")); }
    if (window.Visor) {
      window.Visor.setLanguage?.(next);
      if (window.Visor.restartForLanguage) return window.Visor.restartForLanguage();
      return say(tr("Language saved. Reopen Visor Home."));
    }
    location.reload();
  };
  sheet(tr("Language"), ...[["en", "English"], ["ru", tr("Russian")]].map(([code, label]) => {
    const option = btn(label, () => change(code));
    option.setAttribute("aria-pressed", String(language === code));
    return option;
  }));
}

// Only localize recognizable starter labels. Never translate arbitrary content.
function localizeStarter(saved, defaults) {
  const other = empty((text) => language === "ru" ? text : russian[text] || text);
  saved.pages.forEach((page, index) => {
    const from = other.pages[index], to = defaults.pages[index];
    if (!from || !page.widgets.some(w => from.widgets.some(ref => ref.type === w.type))) return;
    if (page.name === from.name && !saved.pages.some(p => p.name === to.name)) {
      if(saved.start===page.name)saved.start=to.name;
      page.name = to.name;
    }
    page.widgets.forEach(w => {
      const match = from.widgets.findIndex(ref => ref.type === w.type && ref.title === w.title);
      if (match >= 0) w.title = to.widgets[match].title;
    });
  });
  return saved;
}
