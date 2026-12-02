# Goodreads Themes

Themes for every Goodreads page. 12 built-in themes, plus your own.

- **Dark:** Flexoki Dark, One Dark, Ayu Dark, Ayu Mirage, Gruvbox Dark, Gruvbox Dark Hard, Gruvbox Dark Soft
- **Light:** One Light, Ayu Light, Gruvbox Light, Gruvbox Light Hard, Gruvbox Light Soft

## Install

1. Open `chrome://extensions` (or `brave://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select this folder.

## Custom themes

Open the popup and click **Custom themes…**. Paste a theme, or a Zed theme file as it is:

```json
{ "name": "My Theme", "colors": { "bg": "#1e1e2e", "tx": "#cdd6f4", "primary": "#89b4fa" } }
```

To make a theme with an AI agent, click **Copy agent prompt** and paste it into the agent. The full format is in [THEMES.md](THEMES.md).

## Development

- `uv run tools/build_theme.py` rebuilds `generated.css` from the Goodreads stylesheets in `tools/sources.txt`.
- `node tools/build_builtin_themes.mjs` rebuilds `themes/builtin.js`.

## License

The built-in theme colors come from Flexoki and Zed (MIT). See [themes/LICENSES.md](themes/LICENSES.md).
