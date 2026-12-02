# Goodreads Dark Mode

A dark mode extension for Goodreads. It uses the [Flexoki](https://stephango.com/flexoki) dark palette.

## Features

- Flexoki dark theme on all Goodreads pages: the old pages and the new React pages
- Every color rule in Goodreads' own CSS gets a Flexoki override
- `<style>` blocks and `style="..."` attributes in the page also get Flexoki colors
- Toggle on/off from the extension popup
- Persistent settings across sessions
- Dark Reader stops on Goodreads while this theme is on, so the two do not conflict

## Installation

1. Go to `chrome://extensions`
2. Enable **Developer Mode** (top right corner)
3. Click **Load Unpacked**
4. Select the project folder

## How it works

| File | Purpose |
| --- | --- |
| `generated.css` | Overrides for each color rule in the Goodreads stylesheets. A script writes this file. Do not edit it by hand. |
| `styles.css` | Flexoki tokens, the Goodreads design-system tokens, base elements and hand fixes. It loads after `generated.css`. |
| `inline.js` | Maps the colors in `<style>` blocks and `style` attributes at runtime. |
| `content.js` | Sets `data-gr-dark` on `<html>`, adds the Dark Reader lock and swaps the logo. |
| `tools/build_theme.py` | Reads the Goodreads stylesheets and writes `generated.css`. |
| `tools/sources.txt` | The list of Goodreads stylesheet URLs. |

All rules apply only when `<html>` has `data-gr-dark="active"`.

## Update the generated theme

Goodreads puts a hash in each stylesheet name. When Goodreads deploys new CSS, some pages can show light parts again. To fix this:

1. Open the page on Goodreads. In the DevTools console, run:
   `[...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.href).join('\n')`
2. Add the new URLs to `tools/sources.txt`.
3. Run `uv run tools/build_theme.py`.
4. Reload the extension in `chrome://extensions`.

The script keeps downloaded stylesheets in `tools/.cache/`. Use `--offline` to build from the cache only.

If you change the color mapping, change it in `tools/build_theme.py` (`map_color`) and in `inline.js` (`mapColor`).

## Notes

Some elements might not be fully themed. If you find something broken, feel free to open an issue or submit a pull request.

## Contributing

Pull requests are welcome. If something looks off, open an issue.
