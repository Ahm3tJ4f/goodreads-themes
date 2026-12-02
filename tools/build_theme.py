# /// script
# requires-python = ">=3.10"
# dependencies = ["tinycss2>=1.2"]
# ///
"""Generate generated.css: a Flexoki dark override for every color rule
in the Goodreads stylesheets.

Usage:
    uv run tools/build_theme.py            # download sources, then build
    uv run tools/build_theme.py --offline  # use the cached sources only

The stylesheet URLs are in tools/sources.txt (one URL per line). Goodreads
puts a hash in each file name, so refresh the list when Goodreads deploys new
CSS (see README).
"""

from __future__ import annotations

import argparse
import colorsys
import hashlib
import math
import re
import sys
import urllib.request
from pathlib import Path
from urllib.parse import urljoin

import tinycss2
from tinycss2 import ast

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ROOT / "tools" / "sources.txt"
CACHE = ROOT / "tools" / ".cache"
OUT = ROOT / "generated.css"

ATTR = '[data-gr-dark="active"]'

# Classes that Goodreads (Modernizr) puts on <html>. A selector that starts
# with one of these must get the attribute on the same compound.
HTML_CLASSES = {
    "desktop", "mobile", "tablet", "withSiteHeaderTopFullImage", "picture",
    "js", "no-js", "touch", "no-touch", "es5array", "es5date", "es5function",
    "es5object", "strictmode", "es5string", "json", "es5syntax",
    "es5undefined", "es5", "flexbox", "no-flexbox", "no-touchevents",
    "touchevents", "cssanimations", "flexwrap", "csstransforms",
    "localstorage",
}

# ---------------------------------------------------------------- Flexoki --

def hx(s: str) -> tuple[float, float, float]:
    s = s.lstrip("#")
    return tuple(int(s[i:i + 2], 16) / 255 for i in (0, 2, 4))  # type: ignore


BASE = {  # Flexoki base scale
    "black": "#100F0F", "950": "#1C1B1A", "900": "#282726", "850": "#343331",
    "800": "#403E3C", "700": "#575653", "600": "#6F6E69", "500": "#878580",
    "400": "#9F9D96", "300": "#B7B5AC", "200": "#CECDC3", "150": "#DAD8CE",
    "100": "#E6E4D9", "50": "#F2F0E5", "paper": "#FFFCF0",
}
ACCENTS = {  # name: (600, 400)
    "red": ("#AF3029", "#D14D41"),
    "orange": ("#BC5215", "#DA702C"),
    "yellow": ("#AD8301", "#D0A215"),
    "green": ("#66800B", "#879A39"),
    "cyan": ("#24837B", "#3AA99F"),
    "blue": ("#205EA6", "#4385BE"),
    "purple": ("#5E409D", "#8B7EC8"),
    "magenta": ("#A02F6F", "#CE5D97"),
}

# Ramps: (input lightness 0..1 in OkLab, output color). Linear interpolation.
TEXT_RAMP = [  # dark text on white -> light text on black
    (0.00, BASE["100"]), (0.30, BASE["200"]), (0.45, BASE["300"]),
    (0.60, BASE["400"]), (0.70, BASE["500"]), (0.80, BASE["600"]),
    (0.86, BASE["600"]),
]
TEXT_LIGHT_RAMP = [  # light text (it sits on a dark or colored surface)
    (0.86, BASE["200"]), (1.00, BASE["paper"]),
]
BG_RAMP = [  # light surface -> dark surface
    (1.00, BASE["black"]), (0.985, BASE["black"]), (0.965, BASE["950"]),
    (0.93, BASE["900"]), (0.89, BASE["850"]), (0.84, BASE["800"]),
    (0.74, BASE["700"]), (0.62, BASE["600"]), (0.55, BASE["600"]),
]
BG_DARK = BASE["900"]  # opaque dark surfaces (tooltips etc.) stay dark
BORDER_RAMP = [
    (1.00, BASE["950"]), (0.95, BASE["900"]), (0.90, BASE["850"]),
    (0.84, BASE["800"]), (0.72, BASE["700"]), (0.55, BASE["600"]),
    (0.35, BASE["500"]), (0.00, BASE["400"]),
]


def srgb_to_lin(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def oklch(rgb) -> tuple[float, float, float]:
    r, g, b = (srgb_to_lin(c) for c in rgb)
    l_ = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m_ = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s_ = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l_, m_, s_ = (math.copysign(abs(v) ** (1 / 3), v) for v in (l_, m_, s_))
    L = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_
    a = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_
    bb = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
    C = math.hypot(a, bb)
    H = math.degrees(math.atan2(bb, a)) % 360
    return L, C, H


ACCENT_HUES = {name: oklch(hx(c400))[2] for name, (_, c400) in ACCENTS.items()}


def nearest_accent(h: float) -> str:
    return min(ACCENT_HUES, key=lambda n: min(abs(ACCENT_HUES[n] - h), 360 - abs(ACCENT_HUES[n] - h)))


def mix(c1: str, c2: str, t: float) -> tuple[float, float, float]:
    a, b = hx(c1), hx(c2)
    return tuple(a[i] * (1 - t) + b[i] * t for i in range(3))  # type: ignore


def ramp(points, x: float):
    pts = sorted(points, key=lambda p: p[0])
    if x <= pts[0][0]:
        return hx(pts[0][1])
    if x >= pts[-1][0]:
        return hx(pts[-1][1])
    for (x0, c0), (x1, c1) in zip(pts, pts[1:]):
        if x0 <= x <= x1:
            t = 0 if x1 == x0 else (x - x0) / (x1 - x0)
            return mix(c0, c1, t)
    return hx(pts[-1][1])


def fmt(rgb, a: float = 1.0) -> str:
    r, g, b = (max(0, min(255, round(v * 255))) for v in rgb)
    if a >= 0.999:
        return f"#{r:02x}{g:02x}{b:02x}"
    return f"rgba({r},{g},{b},{round(a, 3)})"


# role: text | bg | border | shadow
def map_color(rgb, a: float, role: str) -> str:
    if a <= 0.001:
        return "transparent"
    L, C, H = oklch(rgb)
    chromatic = C >= 0.055 and 0.2 < L < 0.97
    if role == "shadow":
        if chromatic:
            return fmt(hx(ACCENTS[nearest_accent(H)][1]), a)
        return fmt((0, 0, 0), min(1.0, a * 1.6) if a < 1 else 0.6)
    if chromatic:
        c600, c400 = ACCENTS[nearest_accent(H)]
        if role == "text":
            return fmt(hx(c400), a)
        if role == "border":
            return fmt(mix(BASE["black"], c600, 0.45) if L > 0.85 else hx(c600), a)
        # bg
        if L > 0.85:  # pastel surface -> dark tinted surface
            return fmt(mix(BASE["black"], c600, 0.22), a)
        if nearest_accent(H) == "yellow":  # yellow-600 is too light for light text
            return fmt(mix(BASE["black"], c600, 0.7), a)
        return fmt(hx(c600), a)
    # neutral
    if a < 0.95:  # translucent overlays and tints
        if L < 0.5:
            if role == "bg" and a >= 0.3:
                return fmt((0, 0, 0), a)  # modal backdrops stay dark
            return fmt(hx(BASE["paper"]), a)  # darken-on-hover -> lighten
        return fmt(hx(BASE["black"]), a)
    if role == "text":
        return fmt(ramp(TEXT_LIGHT_RAMP if L >= 0.86 else TEXT_RAMP, L))
    if role == "border":
        return fmt(ramp(BORDER_RAMP, L))
    if L < 0.55:
        return fmt(hx(BG_DARK))
    return fmt(ramp(BG_RAMP, L))


NAMED = {
    "white": "#ffffff", "black": "#000000", "red": "#ff0000", "green": "#008000",
    "blue": "#0000ff", "gray": "#808080", "grey": "#808080",
    "silver": "#c0c0c0", "yellow": "#ffff00", "orange": "#ffa500",
    "lightgray": "#d3d3d3", "lightgrey": "#d3d3d3", "darkgray": "#a9a9a9",
    "darkgrey": "#a9a9a9", "whitesmoke": "#f5f5f5", "gainsboro": "#dcdcdc",
    "navy": "#000080", "maroon": "#800000", "darkred": "#8b0000",
    "darkgreen": "#006400", "beige": "#f5f5dc", "ivory": "#fffff0",
    "linen": "#faf0e6", "snow": "#fffafa", "dimgray": "#696969",
    "dimgrey": "#696969", "lightyellow": "#ffffe0", "khaki": "#f0e68c",
    "brown": "#a52a2a", "purple": "#800080", "teal": "#008080",
    "olive": "#808000", "lime": "#00ff00", "aqua": "#00ffff",
    "fuchsia": "#ff00ff", "pink": "#ffc0cb", "tomato": "#ff6347",
    "crimson": "#dc143c", "lightblue": "#add8e6", "lightgreen": "#90ee90",
    "floralwhite": "#fffaf0", "ghostwhite": "#f8f8ff", "seashell": "#fff5ee",
    "cornsilk": "#fff8dc", "oldlace": "#fdf5e6", "antiquewhite": "#faebd7",
}


def parse_color_token(tok):
    """Return (rgb, alpha) or None."""
    if isinstance(tok, ast.HashToken):
        v = tok.value
        if not re.fullmatch(r"[0-9a-fA-F]{3,8}", v) or len(v) not in (3, 4, 6, 8):
            return None
        if len(v) in (3, 4):
            v = "".join(ch * 2 for ch in v)
        rgb = tuple(int(v[i:i + 2], 16) / 255 for i in (0, 2, 4))
        a = int(v[6:8], 16) / 255 if len(v) == 8 else 1.0
        return rgb, a
    if isinstance(tok, ast.IdentToken) and tok.lower_value in NAMED:
        return hx(NAMED[tok.lower_value]), 1.0
    if isinstance(tok, ast.FunctionBlock) and tok.lower_name in ("rgb", "rgba", "hsl", "hsla"):
        nums = []
        for t in tok.arguments:
            if isinstance(t, (ast.NumberToken, ast.PercentageToken, ast.DimensionToken)):
                if isinstance(t, ast.PercentageToken):
                    nums.append(("%", t.value))
                else:
                    nums.append(("n", t.value))
            elif isinstance(t, ast.IdentToken) and t.lower_value == "none":
                nums.append(("n", 0))
            elif isinstance(t, (ast.FunctionBlock,)):
                return None  # var() or calc(): leave alone
        if len(nums) < 3:
            return None
        if tok.lower_name.startswith("rgb"):
            rgb = tuple((v / 100 if k == "%" else v / 255) for k, v in nums[:3])
        else:
            h = nums[0][1] / 360
            s = nums[1][1] / 100
            l = nums[2][1] / 100
            r, g, b = colorsys.hls_to_rgb(h % 1, l, s)
            rgb = (r, g, b)
        a = 1.0
        if len(nums) >= 4:
            k, v = nums[3]
            a = v / 100 if k == "%" else v
        return tuple(min(1, max(0, c)) for c in rgb), max(0.0, min(1.0, a))
    return None


def replace_colors(tokens, role: str, base_url: str | None = None):
    """Return (new_tokens, changed)."""
    out = []
    changed = False
    for tok in tokens:
        parsed = parse_color_token(tok)
        if parsed is not None:
            new = map_color(*parsed, role)
            out.extend(tinycss2.parse_component_value_list(new))
            changed = True
            continue
        if isinstance(tok, ast.URLToken) and base_url:
            out.append(ast.URLToken(tok.source_line, tok.source_column,
                                    urljoin(base_url, tok.value),
                                    f'url("{urljoin(base_url, tok.value)}")'))
            continue
        if isinstance(tok, ast.FunctionBlock):
            if tok.lower_name == "url" and base_url:
                out.append(tok)
                continue
            args, ch = replace_colors(tok.arguments, role, base_url)
            if ch:
                nb = ast.FunctionBlock(tok.source_line, tok.source_column, tok.name, args)
                out.append(nb)
                changed = True
            else:
                out.append(tok)
            continue
        out.append(tok)
    return out, changed


def ser(tokens) -> str:
    return tinycss2.serialize(tokens).strip()


def top_level(tokens):
    return [t for t in tokens if not isinstance(t, (ast.WhitespaceToken, ast.Comment))]


COLOR_LONGHANDS = {
    "color": "text",
    "background-color": "bg",
    "border-color": "border", "border-top-color": "border",
    "border-right-color": "border", "border-bottom-color": "border",
    "border-left-color": "border", "outline-color": "border",
    "column-rule-color": "border", "text-decoration-color": "text",
    "caret-color": "text", "fill": "text", "stroke": "text",
    "-webkit-text-fill-color": "text",
}
BORDER_SHORTHANDS = {
    "border": "border-color", "border-top": "border-top-color",
    "border-right": "border-right-color", "border-bottom": "border-bottom-color",
    "border-left": "border-left-color", "outline": "outline-color",
    "text-decoration": "text-decoration-color",
}
SHADOWS = {"box-shadow", "text-shadow", "-webkit-box-shadow", "-moz-box-shadow"}
KEYWORDS = {"transparent", "inherit", "currentcolor", "initial", "unset", "none", "revert"}


def is_gradient(tok) -> bool:
    return isinstance(tok, ast.FunctionBlock) and "gradient" in tok.lower_name


def is_var(tok) -> bool:
    return isinstance(tok, ast.FunctionBlock) and tok.lower_name == "var"


def convert_decl(name: str, value, base_url: str) -> list[tuple[str, str]]:
    """Map one declaration to override declarations (may be empty).

    Every declaration of a color property is mirrored, also when it has no
    literal color (var(), keywords). The mirror has a higher specificity than
    the original, so all mirrors must exist to keep the original cascade.
    """
    name = name.lower()
    toks = top_level(value)
    has_var = any(is_var(t) for t in toks)
    if name in COLOR_LONGHANDS:
        new, _ = replace_colors(value, COLOR_LONGHANDS[name])
        return [(name, ser(new))]
    if name in BORDER_SHORTHANDS:
        target = BORDER_SHORTHANDS[name]
        role = "text" if name == "text-decoration" else "border"
        for t in toks:
            p = parse_color_token(t)
            if p is not None:
                return [(target, map_color(*p, role))]
            if is_var(t):
                return [(target, ser([t]))]
        if any(isinstance(t, ast.IdentToken) and t.lower_value in ("inherit", "initial", "unset", "revert") for t in toks):
            return [(name, ser(value))]
        if any(isinstance(t, ast.IdentToken) and t.lower_value == "none" for t in toks) or \
                (len(toks) == 1 and isinstance(toks[0], ast.NumberToken)):
            return []
        return [(target, "currentcolor")]
    if name in SHADOWS:
        new, _ = replace_colors(value, "shadow")
        return [(name, ser(new))]
    if name in ("background", "background-image"):
        if has_var:
            return [(name, ser(value))]
        has_grad = any(is_gradient(t) for t in toks)
        out = []
        if name == "background":
            color = None
            for t in toks:
                p = parse_color_token(t)
                if p is not None:
                    color = map_color(*p, "bg")
            if color is None:
                kw = toks[0].lower_value if len(toks) == 1 and isinstance(toks[0], ast.IdentToken) else None
                color = kw if kw in ("inherit", "initial", "unset", "revert") else "transparent"
            out.append(("background-color", color))
        if has_grad:
            imgs = []
            for t in toks:
                if is_gradient(t):
                    new, _ = replace_colors([t], "bg", base_url)
                    imgs.append(ser(new))
                elif isinstance(t, ast.URLToken):
                    imgs.append(f'url("{urljoin(base_url, t.value)}")')
                elif isinstance(t, ast.FunctionBlock) and t.lower_name == "url":
                    arg = [a for a in t.arguments if isinstance(a, ast.StringToken)]
                    imgs.append(f'url("{urljoin(base_url, arg[0].value)}")' if arg else ser([t]))
            if imgs:
                out.append(("background-image", ", ".join(imgs)))
        return out
    return []


# --------------------------------------------------------------- selectors --

def split_selectors(prelude: str) -> list[str]:
    parts, depth, cur = [], 0, ""
    for ch in prelude:
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth -= 1
        if ch == "," and depth == 0:
            parts.append(cur.strip())
            cur = ""
        else:
            cur += ch
    if cur.strip():
        parts.append(cur.strip())
    return parts


def first_compound(sel: str) -> tuple[str, str]:
    depth = 0
    for i, ch in enumerate(sel):
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth -= 1
        elif depth == 0 and ch in " >+~":
            return sel[:i], sel[i:]
    return sel, ""


def prefix_selector(sel: str) -> str | None:
    sel = re.sub(r"\s+", " ", sel.strip())
    if "data-theme" in sel or "data-gr-dark" in sel:
        return None
    if re.search(r"::?-(moz|ms)-", sel):  # vendor pseudo: would drop the rule
        return None
    first, rest = first_compound(sel)
    low = first.lower()
    if low.startswith("html") or low.startswith(":root"):
        tag = "html" if low.startswith("html") else ":root"
        return f"{tag}{ATTR}{first[len(tag):]}{rest}"
    classes = set(re.findall(r"\.([A-Za-z0-9_-]+)", first))
    if classes & HTML_CLASSES and not low.startswith("body"):
        return f"html{ATTR}{first}{rest}"
    return f"{ATTR} {sel}"


# ------------------------------------------------------------------- build --

def walk(rules, base_url: str, out: list[str], seen: set, indent: str = ""):
    for rule in rules:
        if isinstance(rule, ast.AtRule):
            kw = rule.lower_at_keyword
            if kw in ("media", "supports") and rule.content is not None:
                prelude = ser(rule.prelude)
                if kw == "media" and re.fullmatch(r"(only )?print", prelude.strip(), re.I):
                    continue
                inner: list[str] = []
                walk(tinycss2.parse_rule_list(rule.content, True, True), base_url, inner, seen, indent + "  ")
                if inner:
                    out.append(f"{indent}@{kw} {prelude} {{")
                    out.extend(inner)
                    out.append(f"{indent}}}")
            continue
        if not isinstance(rule, ast.QualifiedRule):
            continue
        prelude = ser(rule.prelude)
        decls = tinycss2.parse_declaration_list(rule.content, True, True)
        new_decls = []
        for d in decls:
            if not isinstance(d, ast.Declaration) or d.name.startswith("--"):
                continue
            for n, v in convert_decl(d.lower_name, d.value, base_url):
                new_decls.append(f"{n}: {v}{' !important' if d.important else ''}")
        if not new_decls:
            continue
        sels = [s for s in (prefix_selector(x) for x in split_selectors(prelude)) if s]
        if not sels:
            continue
        key = (indent, tuple(sels), tuple(new_decls))
        if key in seen:
            continue
        seen.add(key)
        out.append(f"{indent}{', '.join(sels)} {{ {'; '.join(new_decls)} }}")


def fetch(url: str, offline: bool) -> str | None:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / (hashlib.sha1(url.encode()).hexdigest()[:12] + ".css")
    if path.exists():
        return path.read_text(encoding="utf-8", errors="replace")
    if offline:
        return None
    req = urllib.request.Request(url, headers={"User-Agent": "goodreads-dark-build"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            text = r.read().decode("utf-8", errors="replace")
    except Exception as e:  # noqa: BLE001
        print(f"skip {url}: {e}", file=sys.stderr)
        return None
    path.write_text(text, encoding="utf-8")
    return text


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true")
    args = ap.parse_args()
    urls = [u.strip() for u in SOURCES.read_text().splitlines()
            if u.strip() and not u.startswith("#")]
    out: list[str] = [
        "/* Generated by tools/build_theme.py. Do not edit by hand. */",
        "/* Flexoki dark overrides for Goodreads' own color rules. */",
    ]
    seen: set = set()
    hashes: set = set()
    for url in urls:
        text = fetch(url, args.offline)
        if text is None:
            continue
        h = hashlib.sha1(text.encode()).hexdigest()
        if h in hashes:
            continue
        hashes.add(h)
        rules = tinycss2.parse_stylesheet(text, True, True)
        chunk: list[str] = []
        walk(rules, url, chunk, seen)
        if chunk:
            out.append(f"\n/* {url.rsplit('/', 1)[-1]} */")
            out.extend(chunk)
    OUT.write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"wrote {OUT} ({OUT.stat().st_size // 1024} KB, {len(seen)} rules)")


if __name__ == "__main__":
    main()
