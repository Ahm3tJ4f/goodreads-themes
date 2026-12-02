# Goodreads Themes: theme format

This document tells you how to write a theme for the Goodreads Themes
extension. It is for people and for AI agents. The options page has a
"Copy agent prompt" button that copies this document with a short request.

## 1. How the extension themes Goodreads

Goodreads uses three style systems on different pages:

- Legacy pages (book shelves, groups, quotes, lists, the home feed) use old
  stylesheets with hundreds of fixed colors.
- New React pages (the book page, author pages, reviews) use design tokens
  (`--color-*` CSS variables) and fixed colors.
- Many pages also have `<style>` blocks and `style=""` attributes.

The extension replaces every color in all three systems with one of the
theme variables below (`--gt-*`). A Goodreads color goes to a variable by its
role and lightness:

| Goodreads color | Theme variable |
| --- | --- |
| White and near-white page backgrounds | `bg`, `bg-2` |
| Light grey panels, inputs, hover backgrounds | `ui`, `ui-2`, `ui-3` |
| Light grey borders | `ui`…`ui-3` |
| Black and dark grey text | `tx-strong`, `tx`, `tx-2` |
| Light grey text (hints, dates, counts) | `tx-3`, `tx-2` |
| Dark surfaces (tooltips, dark buttons) | `inverse-bg` |
| White text on colored or dark surfaces | `on-accent` |
| Teal (Goodreads links, Want to Read) | `link` (text), `primary-bg` (surfaces) |
| Other colors, by hue | `red` … `magenta` (text), `red-bg` … `magenta-bg` (surfaces) |
| Pastel tints (alerts, highlights) | a mix of `<hue>-bg` and `bg` |
| Stars | `rating` |

So you change the whole site with the colors only. You almost never need CSS.

## 2. The theme object

A theme is one JSON object:

```json
{
  "name": "Catppuccin Mocha",
  "appearance": "dark",
  "author": "Your name",
  "colors": {
    "bg": "#1e1e2e",
    "tx": "#cdd6f4",
    "primary": "#89b4fa",
    "rating": "#fab387"
  },
  "css": ""
}
```

| Field | Required | Type | Description |
| --- | --- | --- | --- |
| `name` | yes | string | The name in the theme list. |
| `appearance` | no | `"dark"` or `"light"` | If you leave it out, the extension finds it from `bg`. Set it. Some rules apply only to dark themes (for example, the inverted banner image and logos). |
| `id` | no | string | Lowercase letters, digits and dashes. The default is made from `name`. |
| `author`, `source` | no | string | Shown for credit only. |
| `colors` | yes | object | Hex colors (`#rgb`, `#rrggbb` or `#rrggbbaa`). Only `bg` and `tx` are required. |
| `css` | no | string | Extra CSS for fixes that colors cannot make. See section 5. |

You can also give a list of themes (`[ {...}, {...} ]`).

The JSON Schema is in `themes/schema.json`.

## 3. Colors

Give `bg` and `tx`. The extension makes every color that you do not give.
Give more colors when the made colors are not correct for your theme.

### 3.1 Neutrals (from page background to strongest text)

| Token | Used for | Made from (if not given) |
| --- | --- | --- |
| `bg` | Page background, cards on legacy pages | required |
| `bg-2` | Alternate rows, cards, the header bar, inputs | 6% from `bg` to `tx` |
| `ui` | Panels, borders, menu hover, tabs | 13% from `bg` to `tx` |
| `ui-2` | Hover and selected backgrounds, strong borders | 19% from `bg` to `tx` |
| `ui-3` | Active backgrounds, strongest borders, empty stars | 25% from `bg` to `tx` |
| `tx-3` | Faint text: placeholders, disabled text | 37% from `bg` to `tx` |
| `tx-2` | Muted text: dates, counts, captions | 63% from `bg` to `tx` |
| `tx` | Body text | required |
| `tx-strong` | Headings, book titles, names | `tx` moved 30% toward white (dark) or black (light) |

The neutral scale must go in one direction: from `bg` to `tx-strong`, each
step a little nearer to the text color.

### 3.2 Special neutrals

| Token | Used for | Made from |
| --- | --- | --- |
| `on-accent` | Text on colored buttons and on `inverse-bg` | near white |
| `inverse-bg` | Tooltips, "dark" buttons, Goodreads' black surfaces | `ui` (dark themes), near `tx` (light themes) |

### 3.3 Accents

| Token | Used for | Made from |
| --- | --- | --- |
| `primary` | The main accent | `link` or `cyan` |
| `link` | Links, Want to Read text, focus rings | `primary`, else `cyan` |
| `link-hover` | Links on hover | `link` mixed with `tx-strong` |
| `rating` | Stars, rating bars | `orange` |
| `red`, `orange`, `yellow`, `green`, `cyan`, `blue`, `purple`, `magenta` | Colored text: errors, author names, badges | Flexoki accents |

Each accent also has a surface color: `primary-bg`, `red-bg`, `orange-bg`,
…, `magenta-bg`. Surfaces are button and badge backgrounds with `on-accent`
text on top. Goodreads teal surfaces (the Want to Read button, primary
buttons) use `primary-bg`.

### 3.4 Contrast rules

The extension fixes accent contrast for you. It moves the lightness of
accent text colors until they have at least 3.8:1 contrast on `bg` (4.2:1 for
`link`), and of surface colors until `on-accent` text has 4.5:1 on them. So
an accent that you give can change a little.

It also makes `tx-2` at least 4.5:1 on `ui`, and `tx-3` at least 2.5:1 on
`bg`.

You must check the other neutrals yourself:

| Pair | Minimum contrast |
| --- | --- |
| `tx` on `bg` | 7:1 |
| `tx` on `ui-2` | 4.5:1 |

The options page shows a note when a pair is too low.

## 4. Zed themes

You can paste a Zed theme file (`{"themes": [{"name", "appearance",
"style": {...}}]}`) as it is. The extension converts each theme:

| Zed key | Token |
| --- | --- |
| `editor.background` (else `background`) | `bg` |
| `text` (else `editor.foreground`) | `tx` |
| `text.muted` | `tx-2` |
| `text.placeholder` | `tx-3` |
| `text.accent` | `primary` |
| `terminal.ansi.red`, `green`, `yellow`, `blue`, `cyan` | the accent with the same name |
| The syntax and status colors nearest in hue | `orange`, `purple`, `magenta` and missing accents |

After the conversion, you can edit the result in the options page and save it
as your own theme.

## 5. The `css` field

Use `css` only for fixes that colors cannot make. Examples: a background
image, a filter on an image, a border width, a font.

Rules:

1. The extension puts your CSS inside `html[data-gr-theme="on"] { … }` (CSS
   nesting). So your rules apply only while the theme is on. Do not add that
   prefix yourself. Use `&` for a rule on `<html>` itself.
2. Use the `--gt-*` variables, not fixed colors: `color: var(--gt-tx-strong);`.
   Then the fix stays correct when someone changes the colors.
3. Goodreads uses high specificity and inline styles. Add `!important` when a
   rule does not apply.
4. For a rule that is only for dark or only for light themes, use
   `&[data-gr-appearance="dark"] .selector { … }`.

Example:

```json
"css": ".siteHeader__topLine { border-bottom: 2px solid var(--gt-primary-bg) !important; }\n.BookPageTitleSection__title { font-family: Georgia, serif !important; }"
```

### 5.1 Goodreads selector map

Legacy pages:

| Part | Selectors |
| --- | --- |
| Header | `.siteHeader__topLine`, `.siteHeader__logo`, `.siteHeader__primaryNavInline a`, `.primaryNavMenu__trigger`, `.searchBox__input--navbar` |
| Header menus | `.siteHeader__subNav`, `.dropdown__menu`, `.primaryNavMenu--siteHeaderBrowseMenu` |
| Promo banner | `.siteHeader__topFullImageContainer`, `.siteHeader__topFullImage` |
| Page frame | `.content`, `.mainContentContainer`, `.mainContent`, `.mainContentFloat`, `.leftContainer`, `.rightContainer` |
| Buttons | `.gr-button`, `.gr-button--dark`, `.gr-button--teal` |
| Want to Read | `.wtrButtonContainer`, `.wtrToRead`, `.wtrDown.wtrLeft`, `.wtrDown.wtrRight`, `.wtrShelfList`, `.wantToReadButton__leftUnshelved`, `.wantToReadButton__right` |
| Book lists | `.bookTitle`, `.authorName`, `.elementList`, `.tableList` |
| Home feed | `.gr-newsfeedItem`, `.gr-newsfeedItem__details`, `.gr-childNewsfeedItem__header`, `.gr-commentForm` |
| Boxes | `.bigBox`, `.box.noticeBox`, `.notice`, `.flash` |
| Tabs | `.tabs a`, `.selectedTab`, `.bigTabs a`, `.mediumTabs a` |
| Popups | `.prototip`, `.tooltip`, `.gr-popover`, `.floatingBox`, `.modal`, `.modal__content` |
| Footer | `.responsiveSiteFooter` |

New React pages:

| Part | Selectors |
| --- | --- |
| Header | `.Header`, `.Header__contents`, `.HeaderPrimaryNav a`, `.HeaderSearch__input`, `.HeaderSecondaryNavButton__icon` |
| Wordmark | `.GoodreadsWordmark path` (an inline SVG; set `fill`) |
| Buttons | `.Button--primary`, `.Button--secondary`, `.Button--tertiary`, `.BookActions__button` |
| Book page | `.BookPageTitleSection__title`, `.BookPageMetadataSection__description`, `.ContributorLink__name`, `.RatingStatistics`, `.RatingsHistogram__fill`, `.TruncatedContent__gradientOverlay` |
| Cards | `.BookCard`, `.ReviewCard`, `.Divider` |
| Popups | `.Overlay__window`, `.Overlay__content`, `.Popover__content`, `.FloatingMenu` |
| Other | `.Alert`, `.Spoiler`, `.AvatarGroup__overflowAvatar` |

React pages also read the Goodreads design tokens. The extension sets them
from your colors (for example, `--color-background-body-base: var(--gt-bg)`
and `--color-text-link: var(--gt-link)`). You can set one of them in `css`
with `& { --color-text-link: var(--gt-orange); }`.

## 6. Test a theme

Check these pages. Together they use all three style systems:

| Page | URL |
| --- | --- |
| Home feed | `https://www.goodreads.com/` |
| Book (React) | `https://www.goodreads.com/book/show/5907.The_Hobbit` |
| Shelf (legacy table) | `https://www.goodreads.com/review/list/<user id>` |
| Author (React) | `https://www.goodreads.com/author/show/656983.J_R_R_Tolkien` |
| Quotes | `https://www.goodreads.com/quotes` |
| Lists | `https://www.goodreads.com/list/show/1.Best_Books_Ever` |
| Genres | `https://www.goodreads.com/genres/fantasy` |
| Choice Awards | `https://www.goodreads.com/choiceawards` |

Look at the header menus (Browse, Community, your profile menu) and at the
Want to Read button menu too.

### 6.1 Preview without saving

On any Goodreads page, run this in the DevTools console or with a browser
automation tool. The theme shows at once and is not saved:

```js
window.postMessage({ type: "grt-preview", theme: { name: "Test", colors: { bg: "#1e1e2e", tx: "#cdd6f4" } } }, "*");
```

The extension answers with a message of type `grt-preview-result`. It has
`ok`, and `error` or the full `theme` with every made color:

```js
window.addEventListener("message", (e) => {
  if (e.data?.type === "grt-preview-result") console.log(e.data);
});
```

To stop the preview, send `theme: null`. A reload also stops it.

An agent with browser access can use the preview to test a theme, take
screenshots, and change colors before it gives the final JSON.

### 6.2 Find a part that is wrong

When a part keeps the wrong color:

1. Inspect the element. Find the rule that sets the color.
2. If the color comes from a `--gt-*` variable, change that color in the
   theme.
3. If not, add a rule in `css` with a `--gt-*` variable and, if necessary,
   `!important`.
