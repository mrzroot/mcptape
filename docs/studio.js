const I18N = {
  en: {
    skip: "Skip to content", themeLabel: "Theme", system: "System", light: "Light", dark: "Dark",
    featuresLabel: "Features", presetLabel: "Demo presets", outputLabel: "Analysis results",
    release: "Release v1.0.0", author: "Built by", authorName: "Mohammadreza Zare (mrzroot)",
    timelineTitle: "Recorded exchange timeline", timelineHint: "Shows up to 20 exchanges from each cassette in file order. Duration comes from the recording.",
    frame: "Playback position", before: "Original cassette", after: "New cassette", empty: "No recorded exchanges.", missingList: "Both cassettes need a recorded tools/list result.",
    recorded: "Response", dropped: "No response", recordedError: "Error",
    compatible: "Compatible (exit 0)", breaking: count => `Breaking (${count} changes · exit 1)`,
    parseError: "Input could not be read as a cassette", simulated: "Simulated replay: error −32099",
    heroTitle: "Deterministic VCR & Chaos Proxy for MCP Stdio Servers",
    heroLead: "Record real Model Context Protocol (JSON-RPC 2.0) traffic into .tape.jsonl cassettes, replay offline in CI with zero LLM cost, inject reproducible chaos faults, and catch breaking tools/list schema drift before release.",
    f1t: "Record & Replay",
    f1d: "Proxies NDJSON & Content-Length stdio streams transparently and replays deterministically offline.",
    f2t: "Seeded Chaos",
    f2d: "Test how your agent survives latency spikes, -32099 errors, malformed JSON, dropped replies, or truncated frames.",
    f3t: "Schema Drift Gate",
    f3d: "Exits 1 in CI when tools are removed, required parameters are added, or input types break backwards compatibility.",
    f4t: "Zero Runtime Deps",
    f4d: "Pure Node.js 18+ ESM with TypeScript declarations. Works anywhere without native bindings.",
    labTitle: "Interactive Schema Diff & Chaos Sandbox (Browser Simulation)",
    pBreak: "Breaking v1 → v2 Diff",
    pSafe: "Backwards-Compatible Diff",
    pChaos: "Simulate Chaos Replay",
    oldLabel: "Old Cassette (v1.tape.jsonl)",
    newLabel: "New Cassette (v2.tape.jsonl)",
    runBtn: "Run Diff & Inspect"
  },
  fa: {
    skip: "رفتن به محتوا", themeLabel: "پوسته", system: "سیستم", light: "روشن", dark: "تیره",
    featuresLabel: "امکانات", presetLabel: "نمونه‌های دمو", outputLabel: "نتایج بررسی",
    release: "نسخهٔ ۱٫۰٫۰", author: "ساختهٔ", authorName: "محمدرضا زارع (mrzroot)",
    timelineTitle: "خط زمانی پیام‌های ضبط‌شده", timelineHint: "تا ۲۰ درخواست از هر کاست به ترتیب ثبت نمایش داده می‌شود. مدت هر درخواست از فایل ضبط خوانده می‌شود.",
    frame: "موقعیت بازپخش", before: "کاست اولیه", after: "کاست جدید", empty: "درخواستی ضبط نشده است.", missingList: "هر دو کاست باید نتیجهٔ ضبط‌شدهٔ tools/list داشته باشند.",
    recorded: "پاسخ", dropped: "بدون پاسخ", recordedError: "خطا",
    compatible: "سازگار (کد خروج ۰)", breaking: count => `ناسازگار (${count} تغییر · کد خروج ۱)`,
    parseError: "ورودی به‌عنوان کاست خوانده نشد", simulated: "بازپخش شبیه‌سازی‌شده با خطای ۳۲۰۹۹−",
    heroTitle: "ضبط‌کننده VCR و شبیه‌ساز خطای Chaos برای سرورهای MCP",
    heroLead: "ترافیک واقعی Model Context Protocol (JSON-RPC 2.0) را در فایل .tape.jsonl ضبط کنید، در CI کاملاً آفلاین و بدون هزینه LLM بازپخش کنید، خطای Chaos تزریق کنید و تغییرات شکننده اسکیمای tools/list را پیش از انتشار شکار کنید.",
    f1t: "ضبط و بازپخش آفلاین",
    f1d: "پروکسی شفاف برای NDJSON و Content-Length با بازپخش قطعی و بدون نیاز به سرور زنده.",
    f2t: "تزریق خطای تکرارپذیر",
    f2d: "سنجش تاب‌آوری ایجنت در برابر تأخیر، خطای -32099، JSON خراب، قطع پاسخ یا برش پیام.",
    f3t: "گیت تشخیص تغییر اسکیما",
    f3d: "خروج با کد ۱ در CI هنگام حذف ابزار، افزودن پارامتر اجباری یا تغییر نوع پارامترها.",
    f4t: "بدون وابستگی خارجی",
    f4d: "نوشته‌شده با Node.js 18+ خالص و فایل تایپ TypeScript.",
    labTitle: "آزمایشگاه مقایسه اسکیما و شبیه‌ساز Chaos (شبیه‌سازی مرورگر)",
    pBreak: "تغییر شکننده v1 ← v2",
    pSafe: "تغییر سازگار (ایمن)",
    pChaos: "شبیه‌سازی بازپخش Chaos",
    oldLabel: "کاست قدیمی (v1.tape.jsonl)",
    newLabel: "کاست جدید (v2.tape.jsonl)",
    runBtn: "اجرای بررسی و Diff"
  }
};

const exchange = (seq, method, latencyMs, result) => JSON.stringify({
  type: "exchange", seq, method, latencyMs,
  request: { jsonrpc: "2.0", id: seq, method },
  response: { jsonrpc: "2.0", id: seq, result }
});
const search = {
  name: "search_docs",
  inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] }
};
const noArguments = name => ({ name, inputSchema: { type: "object", properties: {} } });
const withSearchParameter = (name, required) => ({
  ...search,
  inputSchema: {
    ...search.inputSchema,
    properties: { ...search.inputSchema.properties, [name]: { type: "integer" } },
    required: required ? ["query", name] : ["query"]
  }
});
const cassette = (tools, latency) => [
  JSON.stringify({ type: "meta", version: 1, command: ["node", "server.js"] }),
  exchange(1, "initialize", 4, { protocolVersion: "2025-03-26" }),
  exchange(2, "tools/list", latency, { tools }),
  exchange(3, "ping", 6, {})
].join("\n");
const PRESETS = {
  breaking: {
    old: cassette([search, noArguments("ping")], 14),
    next: cassette([withSearchParameter("tenant_id", true)], 18)
  },
  safe: {
    old: cassette([search], 12),
    next: cassette([withSearchParameter("limit", false), noArguments("health")], 10)
  }
};

const oldEl = document.getElementById("oldTape");
const newEl = document.getElementById("newTape");
const outEl = document.getElementById("output");
const badgeEl = document.getElementById("statusBadge");
let mode = "breaking";

function parseTape(txt) {
  const tools = new Map();
  const exchanges = [];
  let hasList = false;
  for (const line of txt.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const obj = JSON.parse(line);
    if (obj.type !== "exchange") continue;
    exchanges.push(obj);
    if (obj.method === "tools/list" && Array.isArray(obj.response?.result?.tools)) {
      hasList = true;
      for (const tool of obj.response.result.tools) tools.set(tool.name, tool);
    }
  }
  return { tools, exchanges, hasList };
}

const preferences = window.tapePreferences;
const copy = () => I18N[preferences.language];
function setBadge(kind, text) {
  const badge = document.createElement("span");
  badge.className = "pill " + kind;
  badge.textContent = text;
  badgeEl.replaceChildren(badge);
}

const timelineOutputs = [document.getElementById("oldTimeline"), document.getElementById("newTimeline")];
const frame = document.getElementById("frame");
const scrubber = document.getElementById("scrubber");
function showFrame() {
  document.getElementById("frameValue").value = new Intl.NumberFormat(preferences.language).format(frame.value);
  for (const output of timelineOutputs) {
    for (const [index, row] of [...(output.querySelector("ol")?.children ?? [])].entries()) {
      if (index + 1 === Number(frame.value)) row.setAttribute("aria-current", "step");
      else row.removeAttribute("aria-current");
    }
  }
}
frame.addEventListener("input", showFrame);

function renderTimeline(output, records) {
  if (!records.length) {
    output.textContent = copy().empty;
    return;
  }
  const list = document.createElement("ol");
  const duration = new Intl.NumberFormat(preferences.language, { style: "unit", unit: "millisecond" });
  for (const record of records.slice(0, 20)) {
    const row = document.createElement("li");
    const method = document.createElement("samp");
    method.dir = "ltr";
    method.textContent = typeof record.method === "string" ? record.method : "—";
    const state = record.response?.error ? copy().recordedError : record.response ? copy().recorded : copy().dropped;
    const timing = Number.isFinite(record.latencyMs) ? " · " + duration.format(record.latencyMs) : "";
    row.append(method, " " + state + timing);
    list.append(row);
  }
  output.replaceChildren(list);
}

function runDiff() {
  let tapes;
  try {
    tapes = [parseTape(oldEl.value), parseTape(newEl.value)];
    tapes.forEach((tape, index) => renderTimeline(timelineOutputs[index], tape.exchanges));
    const size = Math.min(20, Math.max(...tapes.map(tape => tape.exchanges.length)));
    scrubber.hidden = size < 2;
    frame.max = Math.max(1, size);
    showFrame();
  } catch {
    timelineOutputs.forEach(output => output.replaceChildren());
    scrubber.hidden = true;
    setBadge("bad", copy().parseError);
    outEl.textContent = "";
    return;
  }
  if (mode === "chaos") {
    setBadge("warn", copy().simulated);
    outEl.textContent = JSON.stringify({
      replayMode: "chaos:error",
      seed: 42,
      targetTool: "search_docs",
      request: { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "search_docs", arguments: { query: "auth" } } },
      injectedResponse: { jsonrpc: "2.0", id: 7, error: { code: -32099, message: "mcptape chaos injected error for tools/call", data: { chaos: "error", tool: "search_docs" } } }
    }, null, 2);
    return;
  }
  try {
    const [a, b] = tapes;
    if (!a.hasList || !b.hasList) {
      setBadge("warn", copy().missingList);
      outEl.textContent = "";
      return;
    }
    const breaking = [];
    const nonBreaking = [];
    for (const [name, oldT] of a.tools.entries()) {
      if (!b.tools.has(name)) { breaking.push({ kind: "tool_removed", tool: name }); continue; }
      const newT = b.tools.get(name);
      const oP = oldT.inputSchema?.properties || {};
      const nP = newT.inputSchema?.properties || {};
      const oR = new Set(oldT.inputSchema?.required || []);
      const nR = new Set(newT.inputSchema?.required || []);
      for (const r of nR) if (!oR.has(r)) breaking.push({ kind: "required_param_added", tool: name, param: r });
      for (const p of Object.keys(oP)) {
        if (!(p in nP)) breaking.push({ kind: "param_removed", tool: name, param: p });
        else if (oP[p]?.type !== nP[p]?.type) breaking.push({ kind: "param_type_changed", tool: name, param: p, from: oP[p]?.type, to: nP[p]?.type });
      }
      for (const p of Object.keys(nP)) if (!(p in oP) && !nR.has(p)) nonBreaking.push({ kind: "optional_param_added", tool: name, param: p });
    }
    for (const name of b.tools.keys()) if (!a.tools.has(name)) nonBreaking.push({ kind: "tool_added", tool: name });

    const ok = breaking.length === 0;
    const count = new Intl.NumberFormat(preferences.language).format(breaking.length);
    setBadge(ok ? "ok" : "bad", ok ? copy().compatible : copy().breaking(count));
    outEl.textContent = JSON.stringify({ compatible: ok, breaking, nonBreaking }, null, 2);
  } catch {
    setBadge("bad", copy().parseError);
    outEl.textContent = "";
  }
}

function applyPreset(name) {
  mode = name;
  frame.value = 1;
  for (const tab of document.querySelectorAll(".tab")) {
    const selected = tab.dataset.preset === name;
    tab.classList.toggle("active", selected);
    tab.setAttribute("aria-pressed", String(selected));
  }
  oldEl.readOnly = name === "chaos";
  newEl.readOnly = name === "chaos";
  const p = PRESETS[name === "chaos" ? "safe" : name];
  oldEl.value = p.old;
  newEl.value = p.next;
  runDiff();
}

document.querySelectorAll(".tab").forEach((btn) => btn.addEventListener("click", () => applyPreset(btn.dataset.preset)));
document.getElementById("runBtn").addEventListener("click", runDiff);

const language = document.getElementById("langBtn");
const theme = document.getElementById("theme");
function translate() {
  const lang = preferences.language;
  for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = copy()[el.dataset.i18n];
  for (const el of document.querySelectorAll("[data-aria]")) el.setAttribute("aria-label", copy()[el.dataset.aria]);
  for (const el of document.querySelectorAll("[data-portfolio]")) el.href = "https://mrzroot.github.io/?lang=" + lang;
  language.lang = lang === "en" ? "fa" : "en";
  language.textContent = lang === "en" ? "فارسی" : "English";
  language.setAttribute("aria-label", lang === "en" ? "نمایش به فارسی" : "Switch to English");
  document.title = "mcptape · " + copy().heroTitle;
}
language.addEventListener("click", () => {
  preferences.setLanguage(preferences.language === "en" ? "fa" : "en");
  translate();
  runDiff();
});
theme.value = preferences.theme;
theme.addEventListener("change", () => preferences.setTheme(theme.value));
language.hidden = false;
theme.hidden = false;
translate();

applyPreset("breaking");
