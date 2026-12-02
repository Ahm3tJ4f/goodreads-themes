// Shared helpers for the popup and the options page.
(() => {
  "use strict";

  const T = globalThis.GRThemes;
  const BUILTIN = globalThis.GR_BUILTIN_THEMES || [];
  const DEFAULT_ID = "flexoki-dark";

  async function load() {
    const [sync, local] = await Promise.all([
      chrome.storage.sync.get(["enabled", "themeId"]),
      chrome.storage.local.get("customThemes"),
    ]);
    return {
      enabled: sync.enabled !== false,
      themeId: sync.themeId || DEFAULT_ID,
      customThemes: Array.isArray(local.customThemes) ? local.customThemes : [],
    };
  }

  // All themes, normalized. Broken custom themes are skipped.
  // GR_BUILTIN_THEMES holds source colors; normalizeTheme makes the rest.
  const builtin = BUILTIN.map((raw) => ({ ...T.normalizeTheme(raw), builtin: true, raw }));

  function allThemes(customThemes) {
    const custom = [];
    for (const raw of customThemes) {
      try {
        custom.push({ ...T.normalizeTheme(raw), custom: true });
      } catch {
        // A broken theme stays in storage; the options page shows the error.
      }
    }
    return [...builtin, ...custom];
  }

  // Use the theme's colors for the extension's own pages.
  function paintUi(theme) {
    if (!theme) return;
    const s = document.documentElement.style;
    for (const [k, v] of Object.entries(theme.colors)) s.setProperty(`--gt-${k}`, v);
    s.colorScheme = theme.appearance;
  }

  function swatches(theme) {
    const el = document.createElement("span");
    el.className = "swatches";
    el.setAttribute("aria-hidden", "true");
    for (const k of ["bg", "tx", "link", "rating", "red", "green"]) {
      const sw = document.createElement("span");
      sw.style.background = theme.colors[k];
      el.appendChild(sw);
    }
    return el;
  }

  globalThis.GRUi = { DEFAULT_ID, load, allThemes, paintUi, swatches };
})();
