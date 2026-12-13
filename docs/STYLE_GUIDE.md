# Style guide: "Registry"

Kanidm Admin UI should feel like a well-kept staff register: paper and ink, careful
type, ruled lines, and nothing that shouts. People who use it are often not technical
(HR, office managers), and they are making decisions about other people's access. The
interface should look calm, exact and trustworthy, like something kept with care.

The tokens and components live in [`frontend/src/index.css`](../frontend/src/index.css).
This document explains the choices so new UI fits without guesswork.

## Principles

1. **Rules, not boxes.** Structure comes from hairline rules and alignment, the way a
   ledger is ruled. Reach for a border or a line before a background fill, and for a
   background fill before a shadow.
2. **Type does the work.** Hierarchy comes from the condensed/plain pairing, size and weight,
   and small capital labels, not from colour or decoration.
3. **One ink colour.** Blue-black "registry ink" is the only accent. Green, ochre and red
   appear only when they mean something (active, needs attention, destructive).
4. **Icons sit in the text.** An icon is a word: it sits on the baseline next to its
   label, in the label's colour. Icons never get their own tinted tile.
5. **Quiet by default.** No gradients, glows, blur or lift-on-hover. Motion is a short
   fade. If something moves or glows, it had better be telling the user something.

### Things we don't do

These are the patterns that make an interface look generated rather than designed:

- An icon inside a rounded, tinted square (`.icon-tile` style), anywhere.
- Gradients on buttons, cards, bars or backgrounds. Radial "glows" behind headers.
- Many different corner radii. We have exactly two shapes: 3px corners and true circles.
- Drop shadows on things that sit on the page. Only things that float (modals, menus,
  toasts) cast a shadow.
- Cards lifting (`translateY`) on hover.
- Status shown by colour alone. Every status also has a word.
- Rainbow colour coding for categories (people, groups, apps). Categories are named, not
  coloured.

## Colour

Paper-and-ink in light mode, lamplight in dark mode. Neutrals are warm, never pure grey,
white or black.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#f4f0e8` paper | `#15130f` | Page and sidebar |
| `--surface` | `#fbf9f5` sheet | `#1c1914` | Sheets (cards, tables, modals) |
| `--surface-2` | `#efeae0` | `#221e18` | Sunk areas: inputs read-only, item lists |
| `--surface-hover` | `#ebe5d8` | `#29251e` | Hover on rows and ghost buttons |
| `--border` | `#ddd5c6` | `#37322a` | Hairline rules |
| `--border-strong` | `#bfb4a1` | `#4c463b` | Input outlines, header rules |
| `--text` | `#1e1a15` ink | `#ede6d8` | Body text |
| `--text-muted` | `#5e564b` | `#aba191` | Secondary text (7:1 on sheet) |
| `--text-faint` | `#857b6d` | `#7d7365` | Placeholders and decoration only, never for content |
| `--primary` | `#1e4d8c` registry ink | `#93b4e6` | Primary buttons, links, focus, active nav |
| `--success` | `#2e6b3a` | `#8cc79a` | Active accounts, done |
| `--warning` | `#8a5a00` | `#e2b45c` | Ending soon, needs a look |
| `--danger` | `#a3281e` | `#ee8b7f` | Suspended, delete |

The `-soft` tints exist for banners only. Text on `--primary` uses `--on-primary`.

## Type

| Role | Face | Size / weight | Notes |
|---|---|---|---|
| Page title (`h1`) | Oswald | 32px / 500 | Sentence case, normal tracking |
| Section title (`h2`) | Oswald | 19px / 500 | Every sheet's heading |
| Wordmark | Oswald | 19px / 600, uppercase, +0.06em | The sidebar's "Accounts" only |
| Body | Public Sans | 14.5px / 400, line-height 1.55 | |
| Strong UI text | Public Sans | 600 | Names, button labels |
| Label | Public Sans | 11px / 600, uppercase, +0.09em | Table headers, field names, status stamps |
| Figures | Oswald | 44px / 400 | Ledger totals on the home page; always `tabular-nums` |
| Identifiers | system monospace | 13px | UUIDs and links, never usernames in running text |

Oswald is a condensed grotesque: tall, narrow and firm, like the printed headings of a
ledger. It is for headings, figures and initials only; running text is always Public Sans.

Fonts are self-hosted from npm (`@fontsource-variable/*`), so the app makes no requests
to font CDNs. Keep it to these two families.

## Shape, space and depth

- **Radius:** `--radius` (3px) on everything with corners: sheets, buttons, inputs, chips,
  stamps, modals. `50%` only for avatars and radio buttons. No other values.
- **Spacing:** multiples of 4px. 8 within a group, 16 between groups, 24 inside a sheet,
  32+ between page sections.
- **Depth:** sheets are separated from the paper by a 1px `--border` only. `--shadow-float`
  is reserved for modals, popovers and toasts.

## Signature details

These small things make the app recognisable. Use them consistently and sparingly:

- **The double rule.** Every page header ends with a 3px double rule, like the top of a
  register page. Nothing else uses it.
- **Ruled sheet headings.** A sheet's title sits above a hairline rule that runs the full
  width of the sheet.
- **Stamps.** Statuses are small uppercase labels with a 1px border in the status colour
  and no fill, like a rubber stamp: `ACTIVE`, `SUSPENDED`.
- **Monogram avatars.** People are shown as condensed initials in a thin circle. The ring takes
  a faint tint from the person's name, so faces stay distinguishable without a rainbow.
- **Margin notes.** Suggested actions and banners carry a 3px rule on their left edge in
  their tone colour, like a note in the margin.
- **The ledger strip.** Home page totals sit in one ruled strip, divided by vertical
  hairlines, with large condensed figures.

## Components

- **Buttons:** primary is solid ink with `--on-primary` text. Secondary is an outline in
  `--border-strong`. Ghost is text only, gaining `--surface-hover` on hover. Destructive
  actions are an outline in `--danger` until the final confirmation, which is solid.
- **Links:** `--primary`, underlined on hover with a 3px offset.
- **Inputs:** sheet background, `--border-strong` outline, 3px corners. Focus shows a
  2px `--primary` outline with a 2px offset (the same focus style everywhere).
- **Chips** (group names): 1px rule, no fill, ink text. They are names, so they stay ink.
- **Tables:** no zebra striping. Label-style headers above a `--border-strong` rule, then
  hairline rows. A row that opens something gets `--surface-hover` on hover.
- **Navigation:** text with an inline icon. The current page is ink-coloured with a 2px
  `--primary` bar on its left, not a filled pill.
- **Empty states:** a dashed rule border, a plain icon in `--text-faint`, a sentence that
  says what to do next.

## Motion

Opacity fades of 120–150ms, `ease-out`. Nothing slides, scales or bounces, except a modal
appearing. Everything honours `prefers-reduced-motion`.

## Checklist for new UI

- Does it use only the tokens above? No new hex values in components.
- Are icons inline with their labels, in the label's colour?
- Is every corner 3px or a circle?
- Does every status have a word, not just a colour?
- Does it work in both light and dark mode, and does body text meet 4.5:1 contrast?
- Is the copy plain? Address the admin as "you" and say what will happen.
