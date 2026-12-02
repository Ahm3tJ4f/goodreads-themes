# Goodreads Themes

A theme extension for Goodreads. It has 12 built-in themes, and you can add your own.

## Features

- Themes on all Goodreads pages: the old pages and the new React pages.
- 12 built-in themes: [Flexoki](https://stephango.com/flexoki) Dark and the 11 themes that ship with [Zed](https://zed.dev):
  - Dark: Flexoki Dark, One Dark, Ayu Dark, Ayu Mirage, Gruvbox Dark, Gruvbox Dark Hard, Gruvbox Dark Soft.
  - Light: One Light, Ayu Light, Gruvbox Light, Gruvbox Light Hard, Gruvbox Light Soft.
- Custom themes. A theme needs only a name, a background color and a text color. The extension makes the other colors.
- Paste a Zed theme file as it is. The extension converts it.
- Made for AI agents: a documented format ([THEMES.md](THEMES.md)), a JSON Schema, a "Copy agent prompt" button and a live preview hook.
- The popup shows the theme list and an on/off switch. Open Goodreads tabs change at once.
- Dark Reader stops on Goodreads while a theme is on, so the two do not conflict.

## Installation

1. Go to `chrome://extensions` (or `brave://extensions`).
2. Turn on **Developer mode** (top right corner).
3. Click **Load unpacked**.
4. Select the project folder.

## Make your own theme

1. Open the popup and click **Custom themes…** (or open the extension's options page).
2. Paste a theme and click **Save and use**. A minimal theme:

   ```json
   { "name": "My Theme", "colors": { "bg": "#1e1e2e", "tx": "#cdd6f4", "primary": "#89b4fa" } }
   ```

3. Click **Check** to see every color. Click a color to change it.

To start from a built-in theme, click **Copy to editor** on its card.

### With an AI agent

1. Click **Copy agent prompt**. It copies a short request and the full theme format.
2. Paste it into an agent. Replace `<describe the theme you want here>` with your request.
3. Paste the agent's JSON into the editor and click **Save and use**.

An agent with browser access can preview a theme on a Goodreads page before it answers. See [THEMES.md, section 6.1](THEMES.md#61-preview-without-saving).

## How it works

| File | Purpose |
| --- | --- |
| `themes/themes.js` | The theme engine. It checks a theme, makes the missing colors, converts Zed themes and writes the `--gt-*` CSS variables. |
| `themes/builtin.js` | The built-in themes. A script writes this file. |
| `themes/src/` | Source files for themes that do not come from Zed. |
| `generated.css` | Overrides for each color rule in the Goodreads stylesheets, written with the `--gt-*` variables. A script writes this file. |
| `styles.css` | The Goodreads design-system tokens, base elements and hand fixes. It loads after `generated.css`. |
| `inline.js` | Maps the colors in `<style>` blocks and `style` attributes at runtime. |
| `content.js` | Loads the selected theme, sets `data-gr-theme` and `data-gr-appearance` on `<html>`, and adds the Dark Reader lock. |
| `popup/`, `options/`, `ui/` | The popup, the options page and their shared code. |
| `tools/build_theme.py` | Reads the Goodreads stylesheets and writes `generated.css`. |
| `tools/build_builtin_themes.mjs` | Reads the Zed themes and writes `themes/builtin.js`. |

All rules apply only when `<html>` has `data-gr-theme="on"`. A theme only sets the `--gt-*` variables, so one `generated.css` works for every theme.

Settings: `chrome.storage.sync` has `enabled` and `themeId`. `chrome.storage.local` has `customThemes`.

## Update the generated CSS

Goodreads puts a hash in each stylesheet name. When Goodreads deploys new CSS, some pages can show wrong colors again. To fix this:

1. Open the page on Goodreads. In the DevTools console, run:
   `[...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.href).join('\n')`
2. Add the new URLs to `tools/sources.txt`.
3. Run `uv run tools/build_theme.py`.
4. Reload the extension in `chrome://extensions`.

The script keeps downloaded stylesheets in `tools/.cache/`. Use `--offline` to build from the cache only.

If you change the color mapping, change it in `tools/build_theme.py` (`map_color`) and in `inline.js` (`mapColor`).

## Update the built-in themes

Run `node tools/build_builtin_themes.mjs`. It downloads the Zed themes into `tools/.cache/zed/` once. Delete that folder to get new versions.

## Licenses

The built-in theme colors come from Flexoki and from Zed's themes (Ayu, Gruvbox, One). All are MIT licensed. See [themes/LICENSES.md](themes/LICENSES.md).

## Contributing

Pull requests are welcome. If something looks off, open an issue.
