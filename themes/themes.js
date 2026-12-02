// Theme engine. Used by the content script, the popup, the options page and
// tools/build_builtin_themes.mjs (Node). No dependencies.
//
// A theme is a small set of colors (see THEMES.md). normalizeTheme() fills in
// every missing color, and themeToCss() turns a theme into the --gt-* CSS
// variables that generated.css, styles.css and inline.js use.

(function (root) {
  "use strict";

  // ------------------------------------------------------------- colors --

  const clamp01 = (v) => Math.min(1, Math.max(0, v));

  function parseColor(input) {
    if (typeof input !== "string") return null;
    let s = input.trim().toLowerCase();
    if (!s.startsWith("#")) return null;
    s = s.slice(1);
    if (!/^[0-9a-f]+$/.test(s) || ![3, 4, 6, 8].includes(s.length)) return null;
    if (s.length <= 4) s = [...s].map((c) => c + c).join("");
    const n = (i) => parseInt(s.slice(i, i + 2), 16) / 255;
    return { r: n(0), g: n(2), b: n(4), a: s.length === 8 ? n(6) : 1 };
  }

  function toHex(c) {
    const h = (v) => Math.round(clamp01(v) * 255).toString(16).padStart(2, "0");
    return `#${h(c.r)}${h(c.g)}${h(c.b)}`;
  }

  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const unlin = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

  function toOklab(c) {
    const r = lin(c.r), g = lin(c.g), b = lin(c.b);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return {
      L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    };
  }

  function fromOklab({ L, a, b }) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return {
      r: unlin(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
      g: unlin(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
      b: unlin(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
      a: 1,
    };
  }

  function toOklch(c) {
    const { L, a, b } = toOklab(c);
    return { L, C: Math.hypot(a, b), H: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
  }

  const inGamut = (c) => [c.r, c.g, c.b].every((v) => v >= -0.0005 && v <= 1.0005);

  function fromOklch({ L, C, H }) {
    const rad = (H * Math.PI) / 180;
    let c = C;
    let out = fromOklab({ L, a: c * Math.cos(rad), b: c * Math.sin(rad) });
    while (!inGamut(out) && c > 0.001) {
      c *= 0.94;
      out = fromOklab({ L, a: c * Math.cos(rad), b: c * Math.sin(rad) });
    }
    return { r: clamp01(out.r), g: clamp01(out.g), b: clamp01(out.b), a: 1 };
  }

  // Mix in sRGB (t = amount of c2).
  function mix(c1, c2, t) {
    return {
      r: c1.r + (c2.r - c1.r) * t,
      g: c1.g + (c2.g - c1.g) * t,
      b: c1.b + (c2.b - c1.b) * t,
      a: 1,
    };
  }

  function luminance(c) {
    return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  }

  function contrast(c1, c2) {
    const a = luminance(c1), b = luminance(c2);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  // Change the lightness of `color` (keep hue and chroma) until its contrast
  // with `against` is at least `target`. Moves away from `against`.
  function ensureContrast(color, against, target) {
    if (contrast(color, against) >= target) return color;
    const lch = toOklch(color);
    const darker = luminance(against) > 0.18;
    let lo = darker ? 0 : lch.L, hi = darker ? lch.L : 1;
    let best = fromOklch({ ...lch, L: darker ? 0 : 1 });
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      const c = fromOklch({ ...lch, L: mid });
      if (contrast(c, against) >= target) {
        best = c;
        if (darker) lo = mid; else hi = mid;
      } else if (darker) hi = mid; else lo = mid;
    }
    return best;
  }

  // ------------------------------------------------------------- tokens --

  const NEUTRALS = ["bg", "bg-2", "ui", "ui-2", "ui-3", "tx-3", "tx-2", "tx", "tx-strong"];
  const HUES = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "magenta"];
  const ACCENTS = ["primary", ...HUES];

  // Flexoki accents: 400 (for dark themes) and 600 (for light themes).
  // These are the fallbacks for accents that a theme does not give.
  const FALLBACK = {
    red: ["#d14d41", "#af3029"],
    orange: ["#da702c", "#bc5215"],
    yellow: ["#d0a215", "#ad8301"],
    green: ["#879a39", "#66800b"],
    cyan: ["#3aa99f", "#24837b"],
    blue: ["#4385be", "#205ea6"],
    purple: ["#8b7ec8", "#5e409d"],
    magenta: ["#ce5d97", "#a02f6f"],
  };
  const HUE_CENTER = Object.fromEntries(
    HUES.map((h) => [h, toOklch(parseColor(FALLBACK[h][0])).H]),
  );

  // Where each neutral sits between bg (0) and tx (1), in sRGB. From Flexoki.
  const NEUTRAL_MIX = { "bg-2": 0.063, ui: 0.126, "ui-2": 0.19, "ui-3": 0.25, "tx-3": 0.37, "tx-2": 0.63 };

  const slug = (s) =>
    String(s || "theme").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "theme";

  // Fill every token. Throws an Error with a clear message on bad input.
  function normalizeTheme(input) {
    if (!input || typeof input !== "object") throw new Error("A theme must be a JSON object.");
    if (!input.name || typeof input.name !== "string") throw new Error('A theme needs a "name" (string).');
    const given = input.colors || {};
    if (typeof given !== "object") throw new Error('"colors" must be an object.');
    for (const [k, v] of Object.entries(given)) {
      if (!parseColor(v)) throw new Error(`colors.${k}: "${v}" is not a hex color (#rgb, #rrggbb or #rrggbbaa).`);
    }
    const bg = parseColor(given.bg);
    const tx = parseColor(given.tx);
    if (!bg || !tx) throw new Error('"colors" needs at least "bg" and "tx".');

    const appearance = input.appearance || (luminance(bg) < 0.18 ? "dark" : "light");
    if (appearance !== "dark" && appearance !== "light") {
      throw new Error('"appearance" must be "dark" or "light".');
    }
    const dark = appearance === "dark";
    const c = {};
    const get = (k) => (given[k] ? parseColor(given[k]) : null);

    c.bg = bg;
    c.tx = tx;
    for (const [k, t] of Object.entries(NEUTRAL_MIX)) c[k] = get(k) || mix(bg, tx, t);
    // Muted text must stay readable on the panels (ui) too.
    c["tx-2"] = ensureContrast(c["tx-2"], c.ui, 4.5);
    c["tx-3"] = ensureContrast(c["tx-3"], c.bg, 2.5);
    c["tx-strong"] = get("tx-strong") || mix(tx, dark ? { r: 1, g: 1, b: 1 } : { r: 0, g: 0, b: 0 }, 0.3);
    c["on-accent"] = get("on-accent") ||
      (dark ? mix({ r: 1, g: 1, b: 1 }, tx, 0.15) : mix({ r: 1, g: 1, b: 1 }, bg, 0.3));
    c["inverse-bg"] = get("inverse-bg") || (dark ? c.ui : mix(tx, bg, 0.1));

    // Accent text colors: readable on bg.
    for (const h of HUES) {
      const raw = get(h) || parseColor(FALLBACK[h][dark ? 0 : 1]);
      c[h] = ensureContrast(raw, bg, 3.8);
    }
    c.link = ensureContrast(get("link") || get("primary") || c.cyan, bg, 4.2);
    c.primary = get("primary") ? ensureContrast(get("primary"), bg, 3.8) : c.link;
    c["link-hover"] = get("link-hover") || mix(c.link, c["tx-strong"], 0.3);
    c.rating = get("rating") || c.orange;

    // Accent surfaces: readable with on-accent text on top.
    for (const a of ACCENTS) {
      c[`${a}-bg`] = get(`${a}-bg`) || ensureContrast(c[a], c["on-accent"], 4.5);
    }

    const colors = {};
    for (const [k, v] of Object.entries(c)) colors[k] = toHex(v);
    return {
      id: input.id || slug(input.name),
      name: input.name,
      appearance,
      ...(input.author ? { author: String(input.author) } : {}),
      ...(input.source ? { source: String(input.source) } : {}),
      colors,
      css: typeof input.css === "string" ? input.css : "",
    };
  }

  const TOKEN_ORDER = [
    ...NEUTRALS, "on-accent", "inverse-bg", "link", "link-hover", "rating",
    ...ACCENTS, ...ACCENTS.map((a) => `${a}-bg`),
  ];

  // CSS variables for a normalized theme.
  function themeToCss(theme, selector = 'html[data-gr-theme="on"]') {
    const dark = theme.appearance === "dark";
    const lines = TOKEN_ORDER.filter((k) => theme.colors[k]).map((k) => `  --gt-${k}: ${theme.colors[k]};`);
    lines.push(`  --gt-shadow: ${dark ? 1.6 : 1};`);
    lines.push(`  color-scheme: ${dark ? "dark" : "light"};`);
    return `${selector} {\n${lines.join("\n")}\n}`;
  }

  // The theme's own extra CSS, scoped with CSS nesting so it only applies
  // while the theme is on. Use "&" for rules on <html> itself.
  function customCss(theme, selector = 'html[data-gr-theme="on"]') {
    return theme.css && theme.css.trim() ? `${selector} {\n${theme.css}\n}` : "";
  }

  // ----------------------------------------------------------- Zed import --

  const zedColor = (v) => (typeof v === "string" ? parseColor(v) : null);

  // Convert one entry of a Zed theme family ("themes": [...]).
  function zedToTheme(zed, familyAuthor) {
    const s = zed && zed.style;
    if (!s) throw new Error("This Zed theme has no \"style\" object.");
    const bg = zedColor(s["editor.background"]) || zedColor(s.background);
    const tx = zedColor(s.text) || zedColor(s["editor.foreground"]);
    if (!bg || !tx) throw new Error(`Zed theme "${zed.name}": no editor.background or text color.`);

    // Collect every color with some chroma, to find accents by hue.
    const pool = [];
    const add = (v, weight) => {
      const col = zedColor(v);
      if (!col) return;
      const lch = toOklch(col);
      if (lch.C > 0.05) pool.push({ col, lch, weight });
    };
    for (const [k, v] of Object.entries(s)) {
      if (k.startsWith("terminal.ansi.") && !k.includes("dim") && !k.includes("bright")) add(v, 3);
      else if (["error", "warning", "success", "info", "created", "deleted", "modified"].includes(k)) add(v, 2);
    }
    for (const v of Object.values(s.syntax || {})) add(v && v.color, 1);

    const pick = (hue, ansiKey) => {
      const ansi = zedColor(s[`terminal.ansi.${ansiKey}`]);
      if (ansi && toOklch(ansi).C > 0.04) return ansi;
      const dist = (h, ref) => Math.min(Math.abs(h - ref), 360 - Math.abs(h - ref));
      let best = null, score = Infinity;
      for (const p of pool) {
        // Only colors whose closest hue slot is this one.
        const d = dist(p.lch.H, HUE_CENTER[hue]);
        if (d > 25 || HUES.some((o) => o !== hue && dist(p.lch.H, HUE_CENTER[o]) < d)) continue;
        const sc = d - p.weight * 2 - p.lch.C * 20;
        if (sc < score) [best, score] = [p.col, sc];
      }
      return best;
    };

    const colors = { bg: toHex(bg), tx: toHex(tx) };
    const muted = zedColor(s["text.muted"]);
    const placeholder = zedColor(s["text.placeholder"]);
    if (muted) colors["tx-2"] = toHex(muted);
    if (placeholder) colors["tx-3"] = toHex(placeholder);
    const accent = zedColor(s["text.accent"]) || zedColor(s["icon.accent"]);
    if (accent) colors.primary = toHex(accent);

    const map = { red: "red", green: "green", yellow: "yellow", blue: "blue", cyan: "cyan", purple: "magenta" };
    for (const h of HUES) {
      const col = map[h] && h !== "purple" ? pick(h, map[h]) : pick(h, "__none__");
      if (col) colors[h] = toHex(col);
    }
    // ANSI "magenta" is often purple. Use it for purple when nothing closer exists.
    if (!colors.purple && zedColor(s["terminal.ansi.magenta"])) colors.purple = toHex(zedColor(s["terminal.ansi.magenta"]));

    return {
      name: zed.name,
      appearance: zed.appearance === "light" ? "light" : "dark",
      author: familyAuthor || undefined,
      source: "zed",
      colors,
    };
  }

  // Accept our format, a list of ours, or a Zed theme family. Returns a list
  // of raw themes (not yet normalized).
  function parseThemeInput(text) {
    let data;
    try {
      data = typeof text === "string" ? JSON.parse(text) : text;
    } catch (e) {
      throw new Error(`Not valid JSON: ${e.message}`);
    }
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.themes)) {
      if (data.themes.some((t) => t && t.style)) return data.themes.map((t) => zedToTheme(t, data.author));
      return data.themes;
    }
    if (data && data.style) return [zedToTheme(data)];
    return [data];
  }

  const api = {
    NEUTRALS, HUES, ACCENTS, TOKEN_ORDER,
    parseColor, toHex, contrast, mix, toOklch,
    normalizeTheme, themeToCss, customCss, zedToTheme, parseThemeInput, slug,
  };
  root.GRThemes = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
