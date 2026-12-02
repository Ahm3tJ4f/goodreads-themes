// Runtime part of the theme.
//
// generated.css covers Goodreads' external stylesheets. Some pages also have
// <style> blocks in the HTML and style="..." attributes. This script maps the
// colors in those to the theme variables (--gt-*) with the same rules as
// tools/build_theme.py, and writes the result into one <style> element.

(() => {
  const ATTR = '[data-gr-theme="on"]';
  const MARK = "data-grd";

  const hex = (s) => {
    s = s.replace("#", "");
    return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
  };

  // Hue centers to sort colors into 8 accent slots (Flexoki 400).
  const HUE_REF = {
    red: "#D14D41", orange: "#DA702C", yellow: "#D0A215", green: "#879A39",
    cyan: "#3AA99F", blue: "#4385BE", purple: "#8B7EC8", magenta: "#CE5D97",
  };
  const NEUTRALS = ["bg", "bg-2", "ui", "ui-2", "ui-3", "tx-3", "tx-2", "tx", "tx-strong"];
  const TEXT_RAMP = [[0, 8], [0.3, 7], [0.45, 6.67], [0.6, 6.33], [0.7, 6], [0.8, 5.5], [0.86, 5.5]];
  const BG_RAMP = [[0.55, 5.5], [0.62, 5.5], [0.74, 5], [0.84, 4], [0.89, 3], [0.93, 2], [0.965, 1], [0.985, 0], [1, 0]];
  const BORDER_RAMP = [[0, 6.5], [0.35, 6], [0.55, 5.5], [0.72, 5], [0.84, 4], [0.9, 3], [0.95, 2], [1, 1]];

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
  const HUES = Object.fromEntries(Object.entries(HUE_REF).map(([n, c]) => [n, oklch(hex(c))[2]]));
  const nearest = (h) => {
    let best = null;
    let bd = 1e9;
    for (const [n, hh] of Object.entries(HUES)) {
      const d = Math.min(Math.abs(hh - h), 360 - Math.abs(hh - h));
      if (d < bd) [best, bd] = [n, d];
    }
    return best;
  };
  const ramp = (pts, x) => {
    if (x <= pts[0][0]) return pts[0][1];
    if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, p0] = pts[i];
      const [x1, p1] = pts[i + 1];
      if (x >= x0 && x <= x1) return x1 === x0 ? p0 : p0 + ((p1 - p0) * (x - x0)) / (x1 - x0);
    }
    return pts[pts.length - 1][1];
  };
  const v = (name) => `var(--gt-${name})`;
  const neutral = (pos) => {
    const q = Math.round(pos * 4) / 4;
    const i = Math.min(Math.floor(q), NEUTRALS.length - 1);
    const f = q - i;
    if (f < 0.001 || i === NEUTRALS.length - 1) return v(NEUTRALS[i]);
    return `color-mix(in oklab, ${v(NEUTRALS[i])} ${Math.round((1 - f) * 100)}%, ${v(NEUTRALS[i + 1])})`;
  };
  const withAlpha = (expr, a) =>
    a >= 0.999 ? expr : `color-mix(in srgb, ${expr} ${+(a * 100).toFixed(1)}%, transparent)`;

  // role: text | bg | border | shadow. Keep in sync with map_color() in
  // tools/build_theme.py.
  const mapColor = (rgb, a, role) => {
    if (a <= 0.001) return "transparent";
    const [L, C, H] = oklch(rgb);
    const chromatic = C >= 0.055 && L > 0.2 && L < 0.97;
    if (chromatic) {
      const hue = nearest(H);
      const slot = hue === "cyan" ? "primary" : hue; // Goodreads teal = primary
      if (role === "shadow" || role === "text") return withAlpha(v(hue === "cyan" ? "link" : hue), a);
      const surface = v(`${slot}-bg`);
      if (L > 0.85) {
        const pct = role === "border" ? 45 : 22;
        return withAlpha(`color-mix(in oklab, ${surface} ${pct}%, ${v("bg")})`, a);
      }
      return withAlpha(surface, a);
    }
    if (role === "shadow") {
      const alpha = a < 1 ? +a.toFixed(3) : 0.375;
      return `rgb(0 0 0 / calc(${alpha} * var(--gt-shadow, 1)))`;
    }
    if (a < 0.95) {
      if (L < 0.5) {
        if (role === "bg" && a >= 0.3) return `rgba(0,0,0,${+a.toFixed(3)})`;
        return withAlpha(v("tx-strong"), a);
      }
      return withAlpha(v("bg"), a);
    }
    if (role === "text") return L >= 0.86 ? v("on-accent") : neutral(ramp(TEXT_RAMP, L));
    if (role === "border") return neutral(ramp(BORDER_RAMP, L));
    if (L < 0.55) return v("inverse-bg");
    return neutral(ramp(BG_RAMP, L));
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
    el.id === "gr-dark-runtime" || el.id === "grt-theme" || el.classList.contains("darkreader") || el.id === "gr-test-style";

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

  // Promo banners keep their own colors. styles.css inverts the whole banner
  // in dark themes, so the picture and the color beside it stay the same.
  const KEEP_OWN = ".siteHeader__topFullImageContainer, .SiteHeaderBanner__topFullImageContainer, .SiteStrip__topFullImageContainer";

  const processInline = (el) => {
    const style = el.getAttribute("style");
    if (!style || !/color|background|border|shadow|fill|stroke/i.test(style) || el.matches(KEEP_OWN)) {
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
