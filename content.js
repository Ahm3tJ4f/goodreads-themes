// Applies the selected theme to the page.
//
// Storage:
//   chrome.storage.sync   enabled (bool, default true), themeId (string)
//   chrome.storage.local  customThemes (array of theme objects, see THEMES.md)
//
// The page gets:
//   <html data-gr-theme="on" data-gr-appearance="dark|light">
//   <style id="grt-theme">  the --gt-* variables and the theme's own css
//
// Theme changes from the popup or the options page arrive through
// chrome.storage.onChanged, so every open Goodreads tab updates at once.

(() => {
  "use strict";

  const T = globalThis.GRThemes;
  const BUILTIN = globalThis.GR_BUILTIN_THEMES || [];
  const DEFAULT_ID = "flexoki-dark";
  const CACHE_KEY = "grt-cache"; // page localStorage: avoids a flash on load
  const root = document.documentElement;

  let state = { enabled: true, themeId: DEFAULT_ID, customThemes: [] };
  let preview = null; // a theme sent with window.postMessage (not saved)

  // Dark Reader stops on a page that has <meta name="darkreader-lock">.
  // We add it while our theme is on, so the two extensions do not fight.
  function setDarkReaderLock(on) {
    let meta = document.querySelector('meta[name="darkreader-lock"]');
    if (on && !meta) {
      meta = document.createElement("meta");
      meta.name = "darkreader-lock";
      (document.head || root).appendChild(meta);
    } else if (!on && meta) {
      meta.remove();
    }
  }

  function styleEl() {
    let el = document.getElementById("grt-theme");
    if (!el) {
      el = document.createElement("style");
      el.id = "grt-theme";
    }
    // Keep it last, so it comes after the page's own <style> blocks.
    const parent = document.head || root;
    if (el.parentNode !== parent || el.nextElementSibling) parent.appendChild(el);
    return el;
  }

  function paint(on, appearance, css) {
    root.setAttribute("data-gr-theme", on ? "on" : "off");
    if (on) root.setAttribute("data-gr-appearance", appearance);
    else root.removeAttribute("data-gr-appearance");
    styleEl().textContent = on ? css : "";
    setDarkReaderLock(on);
  }

  function findTheme(id) {
    return (
      state.customThemes.find((t) => t && t.id === id) ||
      BUILTIN.find((t) => t.id === id) ||
      BUILTIN.find((t) => t.id === DEFAULT_ID) ||
      BUILTIN[0]
    );
  }

  function compile(raw) {
    const theme = T.normalizeTheme(raw);
    return { theme, css: `${T.themeToCss(theme)}\n${T.customCss(theme)}` };
  }

  function apply() {
    let result;
    try {
      result = compile(preview || findTheme(state.themeId));
    } catch (e) {
      console.warn("[Goodreads Themes] bad theme, using the default:", e.message);
      result = compile(findTheme(DEFAULT_ID));
    }
    paint(state.enabled, result.theme.appearance, result.css);
    try {
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ on: state.enabled, appearance: result.theme.appearance, css: result.css }),
      );
    } catch {
      // localStorage can be blocked. The cache is only an optimization.
    }
  }

  // 1. Paint from the cache at once (no flash of the wrong theme).
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    if (cached && typeof cached.css === "string") paint(cached.on, cached.appearance, cached.css);
    else apply();
  } catch {
    apply();
  }

  // 2. Read the real settings.
  Promise.all([
    chrome.storage.sync.get(["enabled", "themeId"]),
    chrome.storage.local.get("customThemes"),
  ]).then(([sync, local]) => {
    state = {
      enabled: sync.enabled !== false,
      themeId: sync.themeId || DEFAULT_ID,
      customThemes: Array.isArray(local.customThemes) ? local.customThemes : [],
    };
    apply();
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.enabled) state.enabled = changes.enabled.newValue !== false;
    if (changes.themeId) state.themeId = changes.themeId.newValue || DEFAULT_ID;
    if (changes.customThemes) {
      state.customThemes = Array.isArray(changes.customThemes.newValue) ? changes.customThemes.newValue : [];
    }
    apply();
  });

  // Preview hook for theme authors and agents. In the page (DevTools console
  // or a browser automation tool):
  //   window.postMessage({ type: "grt-preview", theme: { name, colors, css } }, "*")
  //   window.postMessage({ type: "grt-preview", theme: null }, "*")   // stop
  // The preview is not saved. Errors come back as { type: "grt-preview-result" }.
  window.addEventListener("message", (event) => {
    if (event.source !== window || !event.data || event.data.type !== "grt-preview") return;
    let reply;
    try {
      if (event.data.theme) {
        const list = T.parseThemeInput(event.data.theme);
        preview = T.normalizeTheme(list[0]);
        reply = { ok: true, theme: preview };
      } else {
        preview = null;
        reply = { ok: true, theme: null };
      }
      apply();
    } catch (e) {
      reply = { ok: false, error: e.message };
    }
    window.postMessage({ type: "grt-preview-result", ...reply }, "*");
  });

  // Keep the theme <style> last when the page adds its own <style> blocks.
  const keepLast = () => {
    const el = document.getElementById("grt-theme");
    if (el && el.nextElementSibling) el.parentNode.appendChild(el);
  };
  document.addEventListener("DOMContentLoaded", () => {
    keepLast();
    if (document.querySelector('meta[name="darkreader-lock"]') === null && state.enabled) setDarkReaderLock(true);
  });
  window.addEventListener("load", keepLast);
})();
