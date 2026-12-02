(() => {
  const root = document.documentElement;
  const colors = matchMedia("(prefers-color-scheme: dark)");
  const read = key => {
    try { return localStorage.getItem(key); } catch { return null; }
  };
  const save = (key, value) => {
    try { localStorage.setItem(key, value); } catch { /* Private storage can be unavailable. */ }
  };
  const validLanguage = value => ["en", "fa"].includes(value);
  const validTheme = value => ["system", "light", "dark"].includes(value);
  const urlLanguage = new URL(location.href).searchParams.get("lang");
  const savedLanguage = read("mrz-lang");
  const savedTheme = read("mrz-theme");
  let language = validLanguage(urlLanguage) ? urlLanguage : validLanguage(savedLanguage) ? savedLanguage :
    (navigator.language?.toLowerCase().startsWith("fa") ? "fa" : "en");
  let theme = validTheme(savedTheme) ? savedTheme : "system";

  function apply() {
    root.lang = language;
    root.dir = language === "fa" ? "rtl" : "ltr";
    root.dataset.theme = theme === "system" ? (colors.matches ? "dark" : "light") : theme;
  }

  window.tapePreferences = {
    get language() { return language; },
    get theme() { return theme; },
    setLanguage(value) {
      if (!validLanguage(value)) return;
      language = value;
      save("mrz-lang", value);
      const updated = new URL(location.href);
      updated.searchParams.set("lang", value);
      history.replaceState(null, "", updated);
      apply();
    },
    setTheme(value) {
      if (!validTheme(value)) return;
      theme = value;
      save("mrz-theme", value);
      apply();
    }
  };

  colors.addEventListener("change", apply);
  apply();
})();
