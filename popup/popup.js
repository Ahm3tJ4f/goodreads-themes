const { load, allThemes, paintUi, swatches } = globalThis.GRUi;

const toggle = document.getElementById("toggle");
const list = document.getElementById("themes");

let state;

function render() {
  const themes = allThemes(state.customThemes);
  const current = themes.find((t) => t.id === state.themeId) || themes[0];
  paintUi(current);
  document.body.classList.toggle("off", !state.enabled);
  toggle.checked = state.enabled;

  list.textContent = "";
  const groups = [
    ["Your themes", themes.filter((t) => t.custom)],
    ["Dark", themes.filter((t) => !t.custom && t.appearance === "dark")],
    ["Light", themes.filter((t) => !t.custom && t.appearance === "light")],
  ];
  for (const [label, items] of groups) {
    if (!items.length) continue;
    const h = document.createElement("div");
    h.className = "group-label";
    h.textContent = label;
    list.appendChild(h);
    for (const t of items) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "theme";
      b.setAttribute("role", "option");
      b.setAttribute("aria-selected", String(t.id === current.id));
      b.append(swatches(t));
      const name = document.createElement("span");
      name.className = "theme-name";
      name.textContent = t.name;
      const check = document.createElement("span");
      check.className = "check";
      check.textContent = "✓";
      b.append(name, check);
      b.addEventListener("click", () => {
        state.themeId = t.id;
        state.enabled = true;
        chrome.storage.sync.set({ themeId: t.id, enabled: true });
        render();
      });
      list.appendChild(b);
    }
  }
}

toggle.addEventListener("change", () => {
  state.enabled = toggle.checked;
  chrome.storage.sync.set({ enabled: state.enabled });
  render();
});

document.getElementById("options").addEventListener("click", () => chrome.runtime.openOptionsPage());

load().then((s) => {
  state = s;
  render();
  list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
});
