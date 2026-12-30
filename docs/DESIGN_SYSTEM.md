# PCMCS Library design system

Short guide to the shared look. Everything lives in `client/src/index.css` (tokens and styles) and
`client/src/components/ui` (components), plus `client/src/popups/Modal.jsx`.

## Fonts

| Use | Font | Notes |
|---|---|---|
| Headings, big numbers | Georgia, then Gelasio | Gelasio has the same letter widths and is used where Georgia is not installed (for example Android) |
| Everything else | Figtree | Weights 400, 500, 600, 700 only |
| Marathi, Hindi | System fonts | Falls back to Nirmala UI, Noto Sans Devanagari, Mangal |

Font files and licenses are in `client/public/fonts`. Numbers use lining figures; tables use tabular figures.

## Tokens

Colors are CSS variables and Tailwind classes. The same values are in `src/constants/theme.js` for JavaScript.

| Token | Value | Use |
|---|---|---|
| `cream` / `cream-deep` | `#faf6f0` / `#f5ede0` | Page and panel backgrounds |
| `line` | `#e8ddd0` | Borders |
| `ink` | `#2d1f0e` | Main text |
| `ink-soft` | `#7a6650` | Secondary text (5.1:1 on cream) |
| `ink-strong` | `#6b563c` | Text on deeper cream and tan chips |
| `dark` | `#1a1612` | Dark fills, selected states |
| `brand` | `#f97316` | Fills, icons and accents. **Not for small text.** |
| `brand-strong` | `#c2410c` | Text and buttons that carry text (5.2:1 with white) |
| `danger`, `success` | `#b91c1c`, `#15803d` | Status text; `-tint` variants for backgrounds |
| `success-line`, `danger-line` | `#bbf7d0`, `#fecaca` | Borders of status chips |
| `danger-bright` | `#dc2626` | Large status figures and icons |
| `line-soft` | `#f0e6d8` | Dividers inside cards |
| `ink-mid` | `#4a3728` | Menu and icon-button text |
| `tan` | `#c4a882` | Hover borders and disabled fills. **Never text.** |
| `C.info`, `C.infoTint` | `#6366f1`, `#eef2ff` | Member figures. In `theme.js` only. |

Shadows: `--shadow-soft` (lists and form cards), `--shadow-card`, `--shadow-pop` (menus), `--shadow-modal`.

Radius: `--radius-sm` 8, `--radius-md` 12, `--radius-lg` 16, `--radius-xl` 24, plus full for pills and avatars.
Page padding: `--page-pad-x` / `--page-pad-y` (16 px on phones, 28 px from tablet up). Touch target: `--touch-target` 44 px.

Type scale: `--fs-display`, `--fs-section`, `--fs-auth`, `--fs-h1` ... `--fs-caption`, `--fs-label`.
The smallest text is 11 px and only for uppercase labels. Letter spacing has three positive values:
`--tracking-badge` 0.06em, `--tracking-label` 0.1em, `--tracking-eyebrow` 0.14em.

## Components

| Component | File | Use |
|---|---|---|
| `Button` | `components/ui/Button.jsx` | `variant`: primary, secondary, outline, ghost, danger. `size`: sm, lg. `loading`, `icon`, `block`, `iconOnly` |
| `Modal` | `popups/Modal.jsx` | Every dialog. `title`, `subtitle`, `icon`, `size`, `footer`, `onClose`, `dismissOnBackdrop` |
| `PageHeader` | `components/ui/PageHeader.jsx` | Top of every page: eyebrow ("Admin" or "Student"), title, one line of help, actions |
| `EmptyState` | `components/ui/EmptyState.jsx` | Icon, heading, sentence, optional action. `compact` inside cards |
| `SearchBox` | `components/ui/SearchBox.jsx` | Search field with a screen-reader label and a clear button |
| `Tabs` | `components/ui/Tabs.jsx` | One-of-many filters (`aria-pressed`). `variant="segmented"` for two or three choices |
| `StatChips` | `components/ui/StatChips.jsx` | Number and label chips. Tones: neutral, brand, success, danger, muted, dark |
| `Field` | `components/ui/Field.jsx` | Form control with a connected label, hint and error |
| `AuthShell` | `components/auth/AuthShell.jsx` | Frame for sign-in, forgot, reset and set-password pages |
| `Spinner` | `components/ui/Spinner.jsx` | Loading indicator that screen readers can hear |

### Rules

- One primary action per screen, in `btn-primary` (dark orange with white text). Use `outline` for the rest. On dark backgrounds use `btn-on-dark`.
- Never use `brand` (`#f97316`) for small text, or as the fill behind small white text.
- Every input needs a visible label or an `aria-label`. `Field` and `SearchBox` do this for you.
- Icon-only buttons need an `aria-label`. On touch screens every button is at least 44 px tall.
- Menus (`role="menu"`): arrows, Home and End move; Escape and Tab close; focus returns to the button.
- Do not define a component inside another component: it is rebuilt on every render and keyboard focus is lost.
- A `sr-only` element inside a sideways-scrolling table needs a positioned scroll box (`relative overflow-x-auto`).
- Run `npm run test:ui` after a UI change.
- Dialogs: use `Modal`. It sets `role="dialog"`, traps focus, closes on Escape, locks the page behind it and returns focus.
- Tables on phones: add `className="rtable-cards"` to the `<table>`, then `data-label` on every `<td>`
  (`data-primary` on the main cell, `data-actions` on the action cell, `data-hide-sm` to hide a cell).
  Use `rtable-lean` plus `data-hide-sm` on cells and `<col>`s to keep a table and drop minor columns.
- Page titles are the only `h1`. Card titles are `h2`; sub-sections inside a card are `h3`.
