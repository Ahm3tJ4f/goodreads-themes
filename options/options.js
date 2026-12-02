const T = globalThis.GRThemes;
const { DEFAULT_ID, load, allThemes, paintUi, swatches } = globalThis.GRUi;
const BUILTIN = globalThis.GR_BUILTIN_THEMES || [];

const $ = (id) => document.getElementById(id);
const toggle = $("toggle");
const grid = $("themes");
const textarea = $("json");
const message = $("message");
const tokens = $("tokens");

let state;
let editingId = null; // id of the custom theme in the editor, if any

function say(text, kind = "") {
  message.textContent = text;
  message.className = `message ${kind}`;
}

function save(patch) {
  const sync = {};
  if ("enabled" in patch) sync.enabled = patch.enabled;
  if ("themeId" in patch) sync.themeId = patch.themeId;
  const jobs = [];
  if (Object.keys(sync).length) jobs.push(chrome.storage.sync.set(sync));
  if ("customThemes" in patch) jobs.push(chrome.storage.local.set({ customThemes: patch.customThemes }));
  Object.assign(state, patch);
  return Promise.all(jobs);
}

// A theme as JSON, without the fields this extension adds.
function exportJson(theme) {
  const { builtin, custom, raw, ...rest } = theme;
  if (!rest.css) delete rest.css;
  return JSON.stringify(rest, null, 2);
}

function edit(raw, id) {
  editingId = id;
  textarea.value = typeof raw === "string" ? raw : exportJson(raw);
  $("editor-title").textContent = id ? `Edit: ${raw.name}` : "New theme";
  check();
  textarea.scrollIntoView({ behavior: "smooth", block: "center" });
}

function link(label, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "link-button";
  b.textContent = label;
  b.addEventListener("click", onClick);
  return b;
}

function render() {
  const themes = allThemes(state.customThemes);
  const current = themes.find((t) => t.id === state.themeId) || themes[0];
  paintUi(current);
  toggle.checked = state.enabled;
  grid.textContent = "";

  // Custom themes first, including broken ones (with their error).
  for (const raw of state.customThemes) {
    let theme = null;
    let error = null;
    try {
      theme = T.normalizeTheme(raw);
    } catch (e) {
      error = e.message;
    }
    grid.appendChild(card(theme || { name: raw?.name || "(no name)", id: raw?.id }, raw, current, error, true));
  }
  for (const t of themes.filter((x) => x.builtin)) grid.appendChild(card(t, t.raw, current, null, false));
}

function card(theme, raw, current, error, custom) {
  const el = document.createElement("div");
  el.className = `card${theme.id === current.id ? " current" : ""}`;
  const top = document.createElement("div");
  top.className = "card-top";
  if (theme.colors) top.appendChild(swatches(theme));
  const name = document.createElement("span");
  name.className = "card-name";
  name.textContent = theme.name;
  const badge = document.createElement("span");
  badge.className = "badge";
  badge.textContent = [custom ? "custom" : "", theme.appearance || ""].filter(Boolean).join(" · ");
  top.append(name, badge);
  el.appendChild(top);

  if (error) {
    const e = document.createElement("div");
    e.className = "card-error";
    e.textContent = error;
    el.appendChild(e);
  }

  const actions = document.createElement("div");
  actions.className = "card-actions";
  if (!error) {
    actions.appendChild(
      link(theme.id === current.id ? "In use" : "Use", () => save({ themeId: theme.id, enabled: true }).then(render)),
    );
  }
  if (custom) {
    actions.appendChild(link("Edit", () => edit(raw, raw.id)));
    actions.appendChild(link("Export", () => download(raw)));
    actions.appendChild(
      link("Delete", () => {
        if (!confirm(`Delete "${theme.name}"?`)) return;
        const customThemes = state.customThemes.filter((t) => t !== raw);
        const patch = { customThemes };
        if (state.themeId === raw.id) patch.themeId = DEFAULT_ID;
        if (editingId === raw.id) editingId = null;
        save(patch).then(render);
      }),
    );
  } else {
    actions.appendChild(
      link("Copy to editor", () => {
        const { id, builtin, ...rest } = raw;
        edit({ ...rest, name: `${theme.name} (custom)` }, null);
      }),
    );
  }
  el.appendChild(actions);
  return el;
}

function download(raw) {
  const blob = new Blob([exportJson(raw) + "\n"], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${T.slug(raw.name)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Parse and check the editor. Returns normalized themes, or null on error.
function check() {
  tokens.textContent = "";
  const text = textarea.value.trim();
  if (!text) {
    say("");
    return null;
  }
  let list;
  try {
    list = T.parseThemeInput(text).map((raw) => ({ raw, theme: T.normalizeTheme(raw) }));
  } catch (e) {
    say(e.message, "error");
    return null;
  }
  const names = list.map((x) => `${x.theme.name} (${x.theme.appearance})`).join(", ");
  const warnings = list.flatMap(({ theme }) => lint(theme));
  say(`OK: ${names}${list.length > 1 ? `\n${list.length} themes will be saved.` : ""}${warnings.length ? `\n${warnings.join("\n")}` : ""}`, "ok");
  if (list.length === 1) renderTokens(list[0].raw, list[0].theme);
  return list;
}

function lint(theme) {
  const c = (k) => T.parseColor(theme.colors[k]);
  const out = [];
  const pairs = [
    ["tx", "bg", 7], ["tx", "ui-2", 4.5], ["link", "bg", 4.2], ["on-accent", "primary-bg", 4.5],
  ];
  for (const [a, b, min] of pairs) {
    const r = T.contrast(c(a), c(b));
    if (r < min) out.push(`Note: ${a} on ${b} has contrast ${r.toFixed(1)} (aim for ${min}).`);
  }
  return out;
}

// Color pickers for every token. Changing one writes it into the JSON.
function renderTokens(raw, theme) {
  const given = (raw && raw.colors) || {};
  for (const k of T.TOKEN_ORDER) {
    if (!theme.colors[k]) continue;
    const row = document.createElement("label");
    row.className = "token";
    row.title = given[k] ? "Set in the theme" : "Made from the other colors. Pick a color to set it.";
    const input = document.createElement("input");
    input.type = "color";
    input.value = theme.colors[k];
    input.addEventListener("change", () => setColor(k, input.value));
    const name = document.createElement("span");
    name.className = "token-name";
    name.textContent = k;
    row.append(input, name);
    if (!given[k]) {
      const auto = document.createElement("span");
      auto.className = "auto";
      auto.textContent = "auto";
      row.appendChild(auto);
    }
    tokens.appendChild(row);
  }
}

function setColor(key, value) {
  let data;
  try {
    data = JSON.parse(textarea.value);
  } catch {
    return;
  }
  if (data.style || Array.isArray(data) || data.themes) {
    // A Zed file or a list: convert to our format first.
    data = T.parseThemeInput(data)[0];
  }
  data.colors = { ...(data.colors || {}), [key]: value };
  textarea.value = JSON.stringify(data, null, 2);
  check();
}

$("check").addEventListener("click", check);

$("save").addEventListener("click", async () => {
  const list = check();
  if (!list) return;
  const builtinIds = new Set(BUILTIN.map((t) => t.id));
  let customThemes = [...state.customThemes];
  let lastId = null;
  for (const { raw, theme } of list) {
    let id = editingId && list.length === 1 ? editingId : raw.id || theme.id;
    if (builtinIds.has(id)) id = `${id}-custom`;
    const stored = { ...raw, id };
    for (const k of Object.keys(stored)) if (stored[k] === undefined) delete stored[k];
    const i = customThemes.findIndex((t) => t.id === id);
    if (i >= 0) customThemes[i] = stored;
    else customThemes.push(stored);
    lastId = id;
  }
  await save({ customThemes, themeId: lastId, enabled: true });
  if (list.length === 1) {
    editingId = lastId;
    $("editor-title").textContent = `Edit: ${list[0].theme.name}`;
  }
  say(`Saved ${list.length === 1 ? `"${list[0].theme.name}"` : `${list.length} themes`}. Open Goodreads tabs now use it.`, "ok");
  render();
});

$("new").addEventListener("click", () => {
  editingId = null;
  textarea.value = "";
  $("editor-title").textContent = "New theme";
  say("");
  tokens.textContent = "";
  textarea.focus();
});

$("file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  edit(await file.text(), null);
  e.target.value = "";
});

$("copy-prompt").addEventListener("click", async () => {
  const doc = await (await fetch(chrome.runtime.getURL("THEMES.md"))).text();
  const current = textarea.value.trim();
  const prompt = [
    "You are making a color theme for the \"Goodreads Themes\" browser extension.",
    "Read the format below. Then write the theme I ask for as one JSON object, in a ```json code block.",
    "Use only the fields in the format. Give at least name, appearance, colors.bg and colors.tx.",
    "Check the contrast rules in the format. Use the css field only for fixes that colors cannot make.",
    current ? `\nStart from this theme:\n\`\`\`json\n${current}\n\`\`\`` : "",
    "\nMy request: <describe the theme you want here>",
    "\n---\n",
    doc,
  ].join("\n");
  await navigator.clipboard.writeText(prompt);
  say("Copied the agent prompt. Paste it into any AI agent, and paste its JSON answer here.", "ok");
});

toggle.addEventListener("change", () => save({ enabled: toggle.checked }));

textarea.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") $("save").click();
});

chrome.storage.onChanged.addListener(() => load().then((s) => ((state = s), render())));

load().then((s) => {
  state = s;
  render();
});
