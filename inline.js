// Runtime part of the theme.
//
// generated.css covers Goodreads' external stylesheets. Some pages also have
// <style> blocks in the HTML and style="..." attributes. This script maps the
// colors in those to Flexoki with the same rules as tools/build_theme.py,
// and writes the result into one <style> element.
//
// Keep mapColor() in sync with map_color() in tools/build_theme.py.

(() => {
  const ATTR = '[data-gr-dark="active"]';
  const MARK = "data-grd";

  const hex = (s) => {
    s = s.replace("#", "");
    return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
  };

  const BASE = {
    black: "#100F0F", 950: "#1C1B1A", 900: "#282726", 850: "#343331",
    800: "#403E3C", 700: "#575653", 600: "#6F6E69", 500: "#878580",
    400: "#9F9D96", 300: "#B7B5AC", 200: "#CECDC3", 150: "#DAD8CE",
    100: "#E6E4D9", 50: "#F2F0E5", paper: "#FFFCF0",
  };
  const ACCENTS = {
    red: ["#AF3029", "#D14D41"],
    orange: ["#BC5215", "#DA702C"],
    yellow: ["#AD8301", "#D0A215"],
    green: ["#66800B", "#879A39"],
    cyan: ["#24837B", "#3AA99F"],
    blue: ["#205EA6", "#4385BE"],
    purple: ["#5E409D", "#8B7EC8"],
    magenta: ["#A02F6F", "#CE5D97"],
  };
  const TEXT_RAMP = [
    [0.0, BASE[100]], [0.3, BASE[200]], [0.45, BASE[300]], [0.6, BASE[400]],
    [0.7, BASE[500]], [0.8, BASE[600]], [0.86, BASE[600]],
  ];
  const TEXT_LIGHT_RAMP = [[0.86, BASE[200]], [1.0, BASE.paper]];
  const BG_RAMP = [
    [0.55, BASE[600]], [0.62, BASE[600]], [0.74, BASE[700]], [0.84, BASE[800]],
    [0.89, BASE[850]], [0.93, BASE[900]], [0.965, BASE[950]],
    [0.985, BASE.black], [1.0, BASE.black],
  ];
  const BG_DARK = BASE[900];
  const BORDER_RAMP = [
    [0.0, BASE[400]], [0.35, BASE[500]], [0.55, BASE[600]], [0.72, BASE[700]],
    [0.84, BASE[800]], [0.9, BASE[850]], [0.95, BASE[900]], [1.0, BASE[950]],
  ];

  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const oklch = ([R, G, B]) => {
    const [r, g, b] = [lin(R), lin(G), lin(B)];
    let l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
    let m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
    let s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
    [l, m, s] = [l, m, s].map(Math.cbrt);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return [L, Math.hypot(a, bb), ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360];
  };
  const HUES = Object.fromEntries(
    Object.entries(ACCENTS).map(([n, [, c400]]) => [n, oklch(hex(c400))[2]]),
  );
  const nearest = (h) => {
    let best = null;
    let bd = 1e9;
    for (const [n, hh] of Object.entries(HUES)) {
      const d = Math.min(Math.abs(hh - h), 360 - Math.abs(hh - h));
      if (d < bd) [best, bd] = [n, d];
    }
    return best;
  };
  const mix = (c1, c2, t) => {
    const a = hex(c1);
    const b = hex(c2);
    return a.map((v, i) => v * (1 - t) + b[i] * t);
  };
  const ramp = (pts, x) => {
    if (x <= pts[0][0]) return hex(pts[0][1]);
    if (x >= pts[pts.length - 1][0]) return hex(pts[pts.length - 1][1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, c0] = pts[i];
      const [x1, c1] = pts[i + 1];
      if (x >= x0 && x <= x1) return mix(c0, c1, x1 === x0 ? 0 : (x - x0) / (x1 - x0));
    }
    return hex(pts[pts.length - 1][1]);
  };
  const fmt = (rgb, a = 1) => {
    const [r, g, b] = rgb.map((v) => Math.max(0, Math.min(255, Math.round(v * 255))));
    return a >= 0.999 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})`;
  };

  // role: text | bg | border | shadow
  const mapColor = (rgb, a, role) => {
    if (a <= 0.001) return "transparent";
    const [L, C, H] = oklch(rgb);
    const chromatic = C >= 0.055 && L > 0.2 && L < 0.97;
    if (role === "shadow") {
      if (chromatic) return fmt(hex(ACCENTS[nearest(H)][1]), a);
      return fmt([0, 0, 0], a < 1 ? Math.min(1, a * 1.6) : 0.6);
    }
    if (chromatic) {
      const [c600, c400] = ACCENTS[nearest(H)];
      if (role === "text") return fmt(hex(c400), a);
      if (role === "border") return fmt(L > 0.85 ? mix(BASE.black, c600, 0.45) : hex(c600), a);
      if (L > 0.85) return fmt(mix(BASE.black, c600, 0.22), a);
      // yellow-600 is too light for light text
      if (nearest(H) === "yellow") return fmt(mix(BASE.black, c600, 0.7), a);
      return fmt(hex(c600), a);
    }
    if (a < 0.95) {
      if (L < 0.5) {
        if (role === "bg" && a >= 0.3) return fmt([0, 0, 0], a);
        return fmt(hex(BASE.paper), a);
      }
      return fmt(hex(BASE.black), a);
    }
    if (role === "text") return fmt(ramp(L >= 0.86 ? TEXT_LIGHT_RAMP : TEXT_RAMP, L));
    if (role === "border") return fmt(ramp(BORDER_RAMP, L));
    if (L < 0.55) return fmt(hex(BG_DARK));
    return fmt(ramp(BG_RAMP, L));
  };

  // Parse any CSS color with a canvas. Returns [rgb, alpha] or null.
  const ctx = document.createElement("canvas").getContext("2d");
  const parseColor = (str) => {
    ctx.fillStyle = "#010203";
    ctx.fillStyle = str;
    const v = ctx.fillStyle;
    if (v === "#010203" && !/^#010203$/i.test(str.trim())) return null;
    if (v.startsWith("#")) return [hex(v), 1];
    const m = v.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(",").map(Number);
    return [[p[0] / 255, p[1] / 255, p[2] / 255], p[3] ?? 1];
  };

  // Also matches colors in var() fallbacks: var(--x, #000).
  const COLOR_RE =
    /#[0-9a-fA-F]{3,8}\b|(?:rgba?|hsla?)\([^()]*\)|(?<![-\w])(?:white|black|gr[ae]y|silver|red|green|blue|yellow|orange|whitesmoke|gainsboro|lightgr[ae]y|darkgr[ae]y|beige|ivory)(?![-\w])/gi;

  const mapValue = (value, role) => {
    let changed = false;
    const out = value.replace(COLOR_RE, (m, offset, str) => {
      // skip text inside url(...)
      const before = str.slice(0, offset);
      if (/url\([^)]*$/i.test(before)) return m;
      const p = parseColor(m);
      if (!p) return m;
      changed = true;
      return mapColor(p[0], p[1], role);
    });
    return changed ? out : null;
  };

  const PROPS = {
    color: "text",
    "background-color": "bg",
    "background-image": "bg",
    "border-top-color": "border",
    "border-right-color": "border",
    "border-bottom-color": "border",
    "border-left-color": "border",
    "outline-color": "border",
    "text-decoration-color": "text",
    "caret-color": "text",
    fill: "text",
    stroke: "text",
    "box-shadow": "shadow",
    "text-shadow": "shadow",
  };
  const KEEP = /^(transparent|inherit|currentcolor|initial|unset|none|revert)$/i;

  const convertStyle = (style, forceImportant) => {
    const decls = [];
    for (const [prop, role] of Object.entries(PROPS)) {
      const v = style.getPropertyValue(prop);
      if (!v) continue;
      const imp = forceImportant || style.getPropertyPriority(prop) === "important";
      if (prop === "background-image" && !/gradient/i.test(v)) continue;
      // Rules from <style> blocks are mirrored also without a literal color
      // (var(), keywords): the mirror is more specific than the original, so
      // every mirror must exist to keep the original cascade.
      let nv;
      if (KEEP.test(v.trim())) {
        if (forceImportant) continue;
        nv = v.trim();
      } else {
        nv = mapValue(v, role) ?? (forceImportant ? null : v.trim());
      }
      if (nv) decls.push(`${prop}: ${nv}${imp ? " !important" : ""}`);
    }
    return decls;
  };

  const prefix = (sel) =>
    sel
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => (/^(html|:root)\b/i.test(s) ? s.replace(/^(html|:root)/i, `$1${ATTR}`) : `${ATTR} ${s}`))
      .join(", ");

  const convertRules = (rules, out) => {
    for (const rule of rules) {
      if (rule instanceof CSSStyleRule) {
        const decls = convertStyle(rule.style, false);
        if (decls.length) out.push(`${prefix(rule.selectorText)} { ${decls.join("; ")} }`);
      } else if (rule instanceof CSSMediaRule || rule instanceof CSSSupportsRule) {
        const inner = [];
        convertRules(rule.cssRules, inner);
        if (inner.length) {
          const kw = rule instanceof CSSMediaRule ? "@media" : "@supports";
          out.push(`${kw} ${rule.conditionText} { ${inner.join("\n")} }`);
        }
      }
    }
  };

  let output = null;
  const sheetCss = new Map(); // <style> element -> css text
  const inlineCss = new Map(); // id -> css text
  let nextId = 1;
  let scheduled = false;

  const flush = () => {
    scheduled = false;
    if (!output) {
      output = document.createElement("style");
      output.id = "gr-dark-runtime";
    }
    if (!output.isConnected) (document.head || document.documentElement).appendChild(output);
    output.textContent = [...sheetCss.values(), ...inlineCss.values()].join("\n");
  };
  const schedule = () => {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(flush);
    }
  };

  const ownStyle = (el) =>
    el.id === "gr-dark-runtime" || el.classList.contains("darkreader") || el.id === "gr-test-style";

  const processStyleElement = (el) => {
    if (ownStyle(el) || !el.sheet) return;
    const out = [];
    try {
      convertRules(el.sheet.cssRules, out);
    } catch {
      return;
    }
    if (out.length) sheetCss.set(el, out.join("\n"));
    else sheetCss.delete(el);
    schedule();
  };

  const processInline = (el) => {
    const style = el.getAttribute("style");
    if (!style || !/color|background|border|shadow|fill|stroke/i.test(style)) {
      const id = el.getAttribute(MARK);
      if (id && inlineCss.delete(id)) schedule();
      return;
    }
    const decls = convertStyle(el.style, true);
    let id = el.getAttribute(MARK);
    if (!decls.length) {
      if (id && inlineCss.delete(id)) schedule();
      return;
    }
    if (!id) {
      id = String(nextId++);
      el.setAttribute(MARK, id);
    }
    inlineCss.set(id, `${ATTR} [${MARK}="${id}"] { ${decls.join("; ")} }`);
    schedule();
  };

  const scan = (root) => {
    if (root.nodeType !== 1) return;
    if (root.tagName === "STYLE") processStyleElement(root);
    if (root.hasAttribute("style")) processInline(root);
    for (const el of root.querySelectorAll("style")) processStyleElement(el);
    for (const el of root.querySelectorAll("[style]")) processInline(el);
  };

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "attributes") {
        processInline(r.target);
      } else if (r.type === "childList") {
        for (const n of r.addedNodes) scan(n);
        for (const n of r.removedNodes) {
          if (n.tagName === "STYLE" && sheetCss.delete(n)) schedule();
        }
        if (r.target.tagName === "STYLE") processStyleElement(r.target);
      } else if (r.type === "characterData" && r.target.parentNode?.tagName === "STYLE") {
        processStyleElement(r.target.parentNode);
      }
    }
  });

  // CSS-in-JS libraries (styled-components) add rules with insertRule(),
  // which fires no mutation. Check the rule count now and then.
  const ruleCounts = new WeakMap();
  setInterval(() => {
    for (const el of document.querySelectorAll("style")) {
      if (ownStyle(el)) continue;
      let n;
      try {
        n = el.sheet ? el.sheet.cssRules.length : 0;
      } catch {
        continue;
      }
      if (ruleCounts.get(el) !== n) {
        ruleCounts.set(el, n);
        processStyleElement(el);
      }
    }
  }, 1500);

  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["style"],
  });
  scan(document.documentElement);
})();
