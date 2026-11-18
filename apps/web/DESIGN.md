---
name: ag.md order desk
description: Order intake for a building-materials depot, where a person checks every line the AI is unsure of.
colors:
  primary: "oklch(0.21 0.012 260)"
  primary-hover: "oklch(0.3 0.012 260)"
  on-primary: "oklch(1 0 0)"
  amber-tint: "oklch(0.965 0.055 88)"
  amber-mark: "oklch(0.89 0.12 88)"
  amber-dot: "oklch(0.77 0.16 75)"
  amber-ink: "oklch(0.47 0.1 65)"
  ok: "oklch(0.5 0.11 155)"
  bad: "oklch(0.52 0.17 27)"
  on-bad: "oklch(1 0 0)"
  bad-tint: "oklch(0.965 0.025 27)"
  dup-ink: "oklch(0.5 0.13 50)"
  dup-tint: "oklch(0.96 0.04 60)"
  flash-green: "oklch(0.72 0.19 150)"
  flash-red: "oklch(0.6 0.23 27)"
  flash-orange: "oklch(0.76 0.17 55)"
  viewfinder: "oklch(0.18 0.004 260)"
  on-viewfinder: "oklch(1 0 0)"
  ground: "oklch(0.955 0.004 250)"
  ground-deep: "oklch(0.925 0.005 250)"
  shell: "oklch(0.955 0.004 250)"
  sheet: "oklch(1 0 0)"
  ink: "oklch(0.21 0.012 260)"
  ink-2: "oklch(0.45 0.012 260)"
  ink-3: "oklch(0.55 0.01 260)"
  line: "oklch(0.925 0.004 250)"
  hover: "oklch(0.972 0.003 250)"
  edge: "oklch(0.21 0.012 260 / 0.13)"
  edge-strong: "oklch(0.21 0.012 260 / 0.3)"
  dark-primary: "oklch(0.96 0.003 260)"
  dark-primary-hover: "oklch(0.87 0.004 260)"
  dark-on-primary: "oklch(0.18 0.004 260)"
  dark-amber-tint: "oklch(0.29 0.045 80)"
  dark-amber-mark: "oklch(0.42 0.085 80)"
  dark-amber-dot: "oklch(0.8 0.15 80)"
  dark-amber-ink: "oklch(0.86 0.12 85)"
  dark-ok: "oklch(0.76 0.13 155)"
  dark-bad: "oklch(0.71 0.16 27)"
  dark-on-bad: "oklch(0.2 0.03 27)"
  dark-bad-tint: "oklch(0.27 0.05 27)"
  dark-dup-ink: "oklch(0.82 0.13 60)"
  dark-dup-tint: "oklch(0.28 0.05 55)"
  dark-ground: "oklch(0.165 0.004 260)"
  dark-ground-deep: "oklch(0.225 0.005 260)"
  dark-shell: "oklch(0.165 0.004 260)"
  dark-sheet: "oklch(0.205 0.005 260)"
  dark-ink: "oklch(0.96 0.003 260)"
  dark-ink-2: "oklch(0.79 0.006 260)"
  dark-ink-3: "oklch(0.67 0.008 260)"
  dark-line: "oklch(0.27 0.005 260)"
  dark-hover: "oklch(0.24 0.006 260)"
  dark-edge: "oklch(1 0 0 / 0.14)"
  dark-edge-strong: "oklch(1 0 0 / 0.32)"
typography:
  wordmark:
    fontFamily: "'Schibsted Grotesk Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "'Schibsted Grotesk Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "'Schibsted Grotesk Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: "calc(1.75 / 1.125)"
  body:
    fontFamily: "'Schibsted Grotesk Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  body-strong:
    fontFamily: "'Schibsted Grotesk Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.5
  scan-count:
    fontFamily: "'Schibsted Grotesk Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "4.5rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.03em"
  phone-title:
    fontFamily: "'Schibsted Grotesk Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.25
  message:
    fontFamily: "'Schibsted Grotesk Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
  small:
    fontFamily: "'Schibsted Grotesk Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "calc(1.25 / 0.875)"
  label:
    fontFamily: "'Schibsted Grotesk Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.5
  button:
    fontFamily: "'Schibsted Grotesk Variable', ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 500
  code:
    fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace"
    fontSize: "13px"
    fontWeight: 400
rounded:
  mark: "4px"
  inner: "12px"
  sheet: "20px"
  pill: "48px"
  full: "9999px"
spacing:
  control-gap: "0.5rem"
  row-y: "0.75rem"
  sheet-gap: "1rem"
  sheet-pad: "1.25rem"
  page-gutter: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    padding: "0 1rem"
    height: "2.5rem"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-primary-disabled:
    backgroundColor: "oklch(0.21 0.012 260 / 0.08)"
    textColor: "{colors.ink-3}"
  button-primary-dark:
    backgroundColor: "{colors.dark-primary}"
    textColor: "{colors.dark-on-primary}"
  button-primary-dark-hover:
    backgroundColor: "{colors.dark-primary-hover}"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    padding: "0 1rem"
    height: "2.5rem"
  button-secondary-hover:
    backgroundColor: "{colors.hover}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    padding: "0 1rem"
    height: "2.5rem"
  button-ghost-hover:
    backgroundColor: "oklch(0.21 0.012 260 / 0.06)"
    textColor: "{colors.ink}"
  button-danger:
    backgroundColor: "{colors.bad}"
    textColor: "{colors.on-bad}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    padding: "0 1rem"
    height: "2.5rem"
  button-danger-hover:
    backgroundColor: "oklch(0.52 0.17 27 / 0.88)"
  button-danger-dark:
    backgroundColor: "{colors.dark-bad}"
    textColor: "{colors.dark-on-bad}"
  icon-button:
    textColor: "{colors.ink-3}"
    rounded: "{rounded.full}"
    size: "2.5rem"
  top-bar:
    backgroundColor: "oklch(0.955 0.004 250 / 0.85)"
    textColor: "{colors.ink}"
    height: "4rem"
  top-bar-dark:
    backgroundColor: "oklch(0.165 0.004 260 / 0.85)"
    textColor: "{colors.dark-ink}"
    height: "4rem"
  wordmark:
    textColor: "{colors.ink}"
    typography: "{typography.wordmark}"
  nav-link:
    textColor: "{colors.ink-2}"
    typography: "{typography.small}"
    rounded: "{rounded.full}"
    padding: "0 0.75rem"
    height: "2.25rem"
  nav-link-active:
    backgroundColor: "oklch(0.21 0.012 260 / 0.07)"
    textColor: "{colors.ink}"
  chip-demo:
    backgroundColor: "oklch(0.21 0.012 260 / 0.06)"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.full}"
    padding: "0.25rem 0.5rem"
  data-tag:
    backgroundColor: "oklch(0.21 0.012 260 / 0.06)"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.full}"
    padding: "0.125rem 0.5rem"
  theme-toggle:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.full}"
    size: "2.5rem"
  theme-toggle-hover:
    backgroundColor: "oklch(0.21 0.012 260 / 0.07)"
    textColor: "{colors.ink}"
  person-picker:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    height: "2.5rem"
  person-avatar:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.full}"
    size: "2rem"
  segmented-tabs:
    backgroundColor: "{colors.ground-deep}"
    rounded: "{rounded.pill}"
    padding: "3px"
  segmented-tab:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
    height: "30px"
  segmented-tab-active:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
  sheet:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.sheet}"
    padding: "1.25rem"
  sheet-dark:
    backgroundColor: "{colors.dark-sheet}"
  sheet-header:
    textColor: "{colors.ink-2}"
    typography: "{typography.small}"
    padding: "0.875rem 1.25rem"
  table-row:
    padding: "0.75rem 1.25rem"
    height: "64px"
  table-row-hover:
    backgroundColor: "{colors.hover}"
  input-field:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.inner}"
    padding: "0 0.75rem"
    height: "2.5rem"
  input-inset:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.inner}"
    padding: "0 0.75rem"
    height: "2.75rem"
  candidate-option:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.inner}"
    padding: "0.625rem 0.75rem"
  status-dot-open:
    backgroundColor: "{colors.amber-dot}"
    rounded: "{rounded.full}"
    size: "0.5rem"
  line-row:
    rounded: "{rounded.inner}"
    padding: "0 0.75rem"
  line-row-lit:
    backgroundColor: "oklch(0.21 0.012 260 / 0.05)"
  line-row-flagged:
    backgroundColor: "{colors.amber-tint}"
    rounded: "{rounded.inner}"
    padding: "0 0.75rem"
  line-row-flagged-lit:
    backgroundColor: "oklch(0.89 0.12 88 / 0.6)"
  field-missing:
    backgroundColor: "{colors.amber-tint}"
    rounded: "{rounded.inner}"
    padding: "0.5rem"
  trace-mark:
    backgroundColor: "transparent"
    rounded: "{rounded.mark}"
    padding: "1px 2px"
  trace-mark-lit:
    backgroundColor: "oklch(0.21 0.012 260 / 0.1)"
  trace-mark-flagged:
    backgroundColor: "{colors.amber-tint}"
  trace-mark-flagged-lit:
    backgroundColor: "{colors.amber-mark}"
  source-bubble:
    backgroundColor: "{colors.ground}"
    typography: "{typography.message}"
    rounded: "18px"
    padding: "0.75rem 1rem"
  action-bar:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.sheet}"
    padding: "1rem 1.25rem"
  override-panel:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.sheet}"
    padding: "1.25rem"
  timeline-row:
    padding: "0.75rem 1.25rem"
  timeline-row-override:
    backgroundColor: "oklch(0.21 0.012 260 / 0.05)"
    rounded: "{rounded.inner}"
    padding: "0.75rem"
  status-bar:
    backgroundColor: "{colors.ink-2}"
    rounded: "{rounded.mark}"
    height: "0.5rem"
  skeleton-bar:
    backgroundColor: "{colors.ground-deep}"
    rounded: "{rounded.inner}"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.sheet}"
    padding: "0.75rem 1rem"
  toast-dark:
    backgroundColor: "{colors.dark-ink}"
    textColor: "{colors.dark-sheet}"
---

# Design System: ag.md order desk

## Overview

**Creative North Star: "The Proofreader's Desk"**

The order desk works like a proof laid out on a desk. A cool grey ground holds white sheets, text sits in ink and grey, and amber marks appear only where someone still has to decide. The customer's own message lies beside the AI draft, and the two are traced to each other phrase by phrase. Everything the machine is sure of stays quiet, so the open questions are what the eye finds first.

There are two themes on one set of role tokens. Slate is the default. Graphite is a near-neutral dark theme that each viewer can choose with the toggle in the top bar. Components name roles (ink, sheet, primary, edge, amber), so both themes restyle them without new code.

Density is moderate. The root font size is 15px, so every rem in the system resolves to 15px. Table rows stand at least 64px tall. Sheets carry soft layered shadows and no borders, and controls are full pills. Schibsted Grotesk sets all text, and JetBrains Mono appears only on product codes and version strings.

The world refuses coloured status pills and KPI tiles on rows. A status is a word in ink, grey, amber ink, green or red, and a small amber dot sits beside it only when a decision is open.

**Key Characteristics:**

- Cool light-grey ground, white sheets and an ink-black primary button.
- A neutral Graphite dark theme on the same role tokens, chosen per viewer.
- Ink and grey for everything settled, amber only for open decisions.
- Green only for outcomes a person confirmed, always with a check icon. Red only for reject and errors.
- 20px outer corners, 12px inner corners, pill-shaped controls.
- Short colour, opacity and shadow transitions of 150 to 250 ms. transitions-dev recipe values win where a recipe sets its own, such as the toast's 350ms open.
- Motion built from transitions-dev recipes: page slide, tab slide, number pop-in, accordion, text swap, success check, toast, shimmer, skeleton reveal and icon swap.

## Colors

Slate uses cool greys at hue 250 to 260 with a faint chroma. Graphite uses near-neutral dark greys at hue 260. The amber family is the only accent in both. Each role below gives the Slate value first and the Graphite value second.

The theme lives in `src/lib/theme.ts`. Graphite is stored per viewer in localStorage under `agmd.theme` and applied as `data-theme="dark"` on the root element before the first render. The dark values sit under `:root[data-theme='dark']`, which also sets `color-scheme: dark`.

### Primary

- Ink Black (`oklch(0.21 0.012 260)`, Graphite `oklch(0.96 0.003 260)`) fills the primary button and the avatar disc. In Slate it lightens to `oklch(0.3 0.012 260)` on hover and carries white text. In Graphite it is near-white, dims to `oklch(0.87 0.004 260)` on hover and carries dark text (`oklch(0.18 0.004 260)`).

### Secondary

The review amber. Its four steps appear only where a decision is open.

- Amber Wash (`oklch(0.965 0.055 88)`, Graphite `oklch(0.29 0.045 80)`) fills a flagged line row, a delivery field the AI could not fill, and a flagged phrase in the source message.
- Highlighter Amber (`oklch(0.89 0.12 88)`, Graphite `oklch(0.42 0.085 80)`) is the stronger fill when a flagged line or phrase is lit by hover or focus. Flagged rows use it at 60% opacity and flagged phrases at full strength.
- Signal Amber (`oklch(0.77 0.16 75)`, Graphite `oklch(0.8 0.15 80)`) is the 8px dot beside an open decision and the 2px underline under a flagged phrase at rest.
- Amber Ink (`oklch(0.47 0.1 65)`, Graphite `oklch(0.86 0.12 85)`) colours flag hints, "Not matched", a missing quantity, open-decision counts and the underline of a lit flagged phrase.

### Tertiary

Outcome colours. They appear once something has been decided.

- Confirmed Green (`oklch(0.5 0.11 155)`, Graphite `oklch(0.76 0.13 155)`) marks "Checked by" and the person's name under a resolved line, an approved or later order in the Inbox, the settled decision bar of an order a person approved, and on the Timeline an approval by a person and a picking close with every item counted. Each of these carries a check icon.
- Reject Red (`oklch(0.52 0.17 27)`, Graphite `oklch(0.71 0.16 27)`) fills the final Reject order button and colours the word Rejected. Text on it uses on-bad, which is white in Slate and a dark red-brown (`oklch(0.2 0.03 27)`) in Graphite. On hover the fill drops to 88% opacity.

Webshop and EDI orders arrive already approved, with no person in the loop. They stay neutral: "Approved, no review needed" in the Inbox and a plain status line on Review, both in Lead Grey.

### Neutral

- Desk Grey, the ground (`oklch(0.955 0.004 250)`, Graphite `oklch(0.165 0.004 260)`), is the page background, the SMS bubble, the photo backdrop and the fill of inset text fields. The shell token holds the same value in each theme and colours the top bar.
- Deep Desk Grey (`oklch(0.925 0.005 250)`, Graphite `oklch(0.225 0.005 260)`) is the segmented tab track and the scrollbar thumb.
- Sheet White (`oklch(1 0 0)`, Graphite `oklch(0.205 0.005 260)`) is every sheet, the decision bar, outlined fields, product candidates, the secondary button, the person picker, the sliding tab pill and the text on the toast.
- Order Ink (`oklch(0.21 0.012 260)`, Graphite `oklch(0.96 0.003 260)`) is the text colour, the focus ring, and the background of the toast and the override panel.
- Lead Grey, ink-2 (`oklch(0.45 0.012 260)`, Graphite `oklch(0.79 0.006 260)`), is secondary text: subtitles, channel labels, the customer's raw words in the line table, inactive tabs and ghost buttons.
- Pencil Grey, ink-3 (`oklch(0.55 0.01 260)`, Graphite `oklch(0.67 0.008 260)`), is tertiary text: column headers, field labels, codes, line numbers, timestamps, placeholders and chevrons.
- Hairline (`oklch(0.925 0.004 250)`, Graphite `oklch(0.27 0.005 260)`) divides content inside sheets, such as table rows, sheet headers and the AI provenance line. The top bar's bottom edge is the one hairline outside a sheet.
- Hover Wash (`oklch(0.972 0.003 250)`, Graphite `oklch(0.24 0.006 260)`) is the hover fill of table rows, the secondary button and the person picker.
- Edge (`oklch(0.21 0.012 260 / 0.13)`, Graphite `oklch(1 0 0 / 0.14)`) is the 1px ring around fields, product candidates, the secondary button, the person picker and the tab pill. Strong Edge (`oklch(0.21 0.012 260 / 0.3)`, Graphite `oklch(1 0 0 / 0.32)`) is a candidate's ring on hover.

Translucent ink does the quiet work, and because it is mixed from ink it turns into a light wash in Graphite. The steps are 5% on a lit draft line and the override row on the Timeline, 6% on the Demo data tag, the other data tags, the sample banner and ghost and icon-button hover, 7% on the current nav link and theme-toggle hover, 8% on a disabled primary button, 10% on a lit source phrase and 14% on text selection.

### Named rules

**The Open Decision Rule.** Amber appears only where a person still has to decide something. When nothing on a screen is open, nothing on it is amber.

**The Single Accent Rule.** Amber is the only accent. The primary button is ink, the top bar is the ground colour, and no other hue frames or decorates the page.

**The Earned Green Rule.** Green marks an outcome a person settled, such as a line checked by name or an order approved, and it always comes with a check icon. It never stands for AI confidence. Orders that arrive approved from another system stay neutral.

**The No Status Pill Rule.** A status is text with an 8px amber dot only when a decision is open. Rows never carry coloured pills or KPI tiles.

**The Roles Not Values Rule.** Components read role tokens and never a literal colour, because Graphite redefines the same names.

**The Scan Flash Rule.** The Pick screen is the one place where green, red and orange fill the whole screen, because a picker has to notice a scan without looking at the phone (D-006). The flash colours are `--color-flash-green`, `--color-flash-red` and `--color-flash-orange`, the same in both themes. Orange means "read twice". It is not the review amber and never stands for an open decision.

Some literals in the build stay fixed across themes and fall outside the system: the shadow colours of the button elevation (`oklch(0.2 0.01 260)` at several opacities, and the primary's `oklch(1 0 0 / 0.14)` top highlight) and the photo outline `oklch(0 0 0 / 0.1)`. `--color-ok-tint` is defined and unused.

## Typography

Schibsted Grotesk Variable sets every word of the interface, falling back to ui-sans-serif and system-ui. JetBrains Mono Variable is kept for codes: SKUs, EANs and the prompt version in the AI provenance line. Both load from Fontsource packages.

The hierarchy leans on weight (400, 500, 600, and 700 for the wordmark) more than size. Sizes run from 0.75rem on the Demo data tag to 28px on page titles, and most text sits at 13 to 15px. All rem values resolve against the 15px root, so 0.875rem is about 13px.

### Hierarchy

- Wordmark (700, 17px, tracking -0.02em) sets "ag.md" in the top bar and nothing else.
- Headline (600, 28px, line height 1.25, tracking -0.02em) is the page title, "Inbox" or the customer's name on Review.
- Title (600, 1.125rem) heads a section inside a sheet, such as "Lines".
- Body (400, 1rem, line height 1.5) is the default for table cells, delivery values and paragraphs. Body strong (500) marks names, product names and status lines.
- Message (400, 1rem, line height 1.625) sets the customer's own words in the SMS bubble, the email body and the paste box. The SMS bubble caps its measure at 44ch.
- Small (400, 0.875rem) carries secondary lines such as organisation names, hints, timestamps and the provenance line. Tab and nav labels use it at 500.
- Label (500, 13px) heads table columns and names fields, always in Pencil Grey and sentence case.
- Button (500, 15px) is the label inside every button.
- Code (JetBrains Mono, 400, 13px) shows SKUs under product names and in candidate options, and the prompt version.
- Scan count (600, 4.5rem, line height 1, tracking -0.03em, tabular) is the "18/20" on the Pick screen, sized to read at arm's length. The Overview uses the same size for errors blocked per checkpoint, at 3rem below 640px. Phone title (600, 22px) is the customer's name above it, which leaves more of a phone screen to the count.
- Fields on the Pick screen set 16px, because iPhone Safari zooms the whole page when a smaller field takes focus.

### Named rules

**The Mono For Codes Rule.** JetBrains Mono appears only on machine identifiers: SKUs, EANs, prompt versions and ERP references. Quantities, dates and counts stay in the grotesk.

**The Tabular Figures Rule.** Numbers that line up in a column or change in place use tabular figures: quantities, line counts, order numbers, delivery dates, match percentages and tab counts. In Schibsted Grotesk the feature also widens periods and colons, so a sentence or a clock time that does not line up with anything stays out of it.

## Layout

Pages sit in a centred container up to 1440px wide, with a 1rem side gutter on phones and 1.5rem from 640px up. The sticky top bar is 4rem tall and spans the same container. A page title block sits 1.5rem above the first sheet.

Sheets stack 1rem apart. Inside a sheet, content starts 1.25rem from the edge, table rows take 0.75rem of vertical padding, and buttons in a group sit 0.5rem apart. Draft line rows are inset 0.5rem from the sheet edge so their 12px wash has room to round.

Breakpoints are Tailwind's defaults at 640px, 768px and 1024px. The Inbox table shows all seven columns from 768px and folds to customer, check state and chevron below that. On the Review screen a 12-column grid starts at 1024px, with the source message in 5 columns (sticky 6rem from the top) and the draft in 7. Below 1024px the two stack with the source first. The decision bar sticks 1rem above the viewport bottom from 640px and sits inline below it.

The Timeline uses the same 12-column grid from 1024px, with the answer and the order details in 5 columns (sticky 6rem from the top) and the record in 7. Below 1024px the order is answer, record, order details, so a long list of lines never pushes the record down. The Overview's checkpoint sheet has three columns from 640px, and Overrides and Orders by status sit side by side from 1024px.

## Elevation & Depth

Depth comes from tone and two soft shadows. The ground sits lowest, sheets rest on it with a faint two-layer shadow, and only elements that float over scrolling content take the heavier float shadow. Controls get a 1px Edge ring in place of a border, and focus is always shown in ink. Graphite keeps the same two levels and adds a faint light edge inside each shadow, since a dark shadow alone does little on a dark ground.

### Shadow vocabulary

- Sheet rest (`--shadow-sheet`) sits under every sheet. Slate uses `0 1px 2px oklch(0.2 0.01 260 / 0.04), 0 6px 20px -8px oklch(0.2 0.01 260 / 0.08)`. Graphite uses `0 0 0 1px oklch(1 0 0 / 0.06), 0 6px 20px -8px oklch(0 0 0 / 0.5)`.
- Float (`--shadow-float`) lifts the sticky decision bar and the toast. Slate uses `0 2px 4px oklch(0.2 0.01 260 / 0.06), 0 16px 40px -12px oklch(0.2 0.01 260 / 0.22)`. Graphite uses `0 0 0 1px oklch(1 0 0 / 0.08), 0 16px 40px -12px oklch(0 0 0 / 0.7)`.
- Edge ring (`0 0 0 1px var(--color-edge)`) outlines text fields, the Other product select, product candidates and the person picker. Candidates move to `var(--color-edge-strong)` on hover.
- Primary button elevation is a 1px inset top highlight over two soft drops: `inset 0 1px 0 oklch(1 0 0 / 0.14), 0 1px 2px oklch(0.2 0.01 260 / 0.2), 0 4px 12px -4px oklch(0.2 0.01 260 / 0.35)`. On hover it grows to `inset 0 1px 0 oklch(1 0 0 / 0.16), 0 2px 4px oklch(0.2 0.01 260 / 0.2), 0 8px 20px -6px oklch(0.2 0.01 260 / 0.4)`. A disabled primary has no shadow.
- Secondary button elevation is the Edge ring plus `0 1px 2px oklch(0.2 0.01 260 / 0.06)`. On hover the ring darkens to Strong Edge and the drop becomes `0 2px 6px -2px oklch(0.2 0.01 260 / 0.12)`.
- Tab pill (`0 0 0 1px var(--color-edge), 0 1px 2px oklch(0.2 0.01 260 / 0.08)`) lifts the active segment off its track.
- Ink ring (`0 0 0 2px var(--color-ink)`) marks a focused field, a selected product candidate and the intake sheet while a file is dragged over the page. Every other focusable element gets a 2px solid ink outline offset by 2px.

### Named rules

**The Two Shadows Rule.** A surface either rests on the sheet shadow or floats on the float shadow. Only the decision bar and the toast float. Buttons carry their own small elevation, which grows on hover and never reaches float.

**The Edge In The Shadow Rule.** Sheets never take a CSS border. Slate separates them by tone and soft shadow, and Graphite folds a 1px light edge (6% white at rest, 8% when floating) into the same shadow tokens.

## Shapes

Corners are concentric. Sheets, the decision bar and the toast round at 20px. Anything nested inside a sheet (line rows, fields, the missing-field wash, product candidates, photos, inset inputs) rounds at 12px. The segmented tabs, their track and their sliding pill use the 48px pill radius from the transitions-dev Tabs sliding recipe. Buttons, nav links, the theme toggle, the person picker, the Demo data tag and status dots use full rounding, which looks the same as the pill radius at their heights. Traced phrases round at 4px so the highlight hugs the text, and the highlight clones its edges when a phrase wraps.

The SMS bubble is the one off-scale shape. It rounds at 18px with a small 0.375rem corner at the bottom left, like a received message.

### Named rules

**The Twenty Outside, Twelve Inside Rule.** Outer surfaces use 20px, everything nested in a sheet uses 12px, and controls are pills. A new radius needs a reason these cannot cover.

## Components

### Buttons

Pill-shaped, 2.5rem tall with 1rem side padding and 15px medium labels. Background, colour, shadow and scale change over 200ms ease-out, and a press scales the button to 0.96. The 200ms sits between the two duration tokens and is not a token itself.

- Primary is ink-black with white text in Slate and near-white with dark text in Graphite. It reads as raised: a 1px inset highlight along the top edge and layered soft shadows that grow on hover (see Elevation & Depth). Disabled, it drops to an 8% ink wash with Pencil Grey text and loses its shadow. It marks the one committing action in a view, such as Approve order or Read message.
- Secondary is a Sheet White pill with the Edge ring and a faint drop. On hover it turns Hover Wash, the ring darkens to Strong Edge and the drop widens. It is the default variant, used for Reject, Paste text, Choose file, Save and Confirm line.
- Ghost has no fill and Lead Grey text, and takes a 6% ink wash with ink text on hover. It is used for Cancel.
- Danger is Reject Red with on-bad text and drops to 88% opacity on hover. It appears only on the final Reject order inside the reject form.
- Icon buttons, such as the pencil that opens a line for editing, are 2.5rem circles in Pencil Grey with the ghost hover.

### Chips

The Demo data tag is a pill with a 6% ink wash and Lead Grey text at 0.75rem medium. It shortens to "Demo" below 1024px.

Data tags (`DataTag` in `src/components/ui.tsx`) have the same look and say something about the data: SIMULATED on ERP events, Sample on KPI numbers while `/api/kpi` is missing, and "Off in Norway" on a checkpoint that holds events while the country does not run it. They are neutral in both themes and never stand for a status.

### Cards / containers

Sheets use Sheet White, 20px corners and the sheet shadow, and have no border. A sheet header row, such as the channel and sender above a source message, has 0.875rem by 1.25rem padding and a hairline below it. Body padding is 1.25rem. Tables run edge to edge inside a sheet, with hairlines between rows and the Hover Wash on hover.

### Inputs / fields

Two field styles exist. Outlined fields (delivery address, delivery date, quantity, the Other product select) are Sheet White with 12px corners and the Edge ring, 2.5rem tall, with the select at 2.25rem. Inset fields (the paste box and the reject reason) fill with the ground colour and have no ring. Both take the 2px ink ring on focus and an ink caret.

Product candidates are radio cards: Sheet White, 12px corners and the Edge ring, with an ink-coloured radio. A selected candidate takes the 2px ink ring.

A delivery field the AI could not fill sits in an Amber Wash panel with its hint in Amber Ink above the input. Fields have no separate error style.

### Navigation

A sticky 4rem top bar in the shell colour (the ground) at 85% opacity with a medium backdrop blur and a hairline bottom edge. It reads the ordinary role tokens in both themes. The ag.md wordmark sits at the left with the depot name in Lead Grey, then the link to the acting role's home: Inbox, Pick list, Load list or Overview. The right side holds the Demo data tag, the SE/DK/NO segmented tabs, the theme toggle and the person picker.

Nav links are 2.25rem pills in Lead Grey that turn ink on hover. The current link is ink on a 7% ink wash. The person picker is a Sheet White pill with the Edge ring, an ink-black avatar disc with a white letter, and a native select laid over it. Below 640px the Inbox link, the depot name and the theme toggle drop away, and the picker shows only the avatar and chevron. Review pages open with a small Lead Grey back link to the Inbox.

### Theme toggle

A 2.5rem circular icon button in Lead Grey that takes a 7% ink wash and ink text on hover. It shows a moon in Slate and a sun in Graphite. It follows the transitions-dev Icon swap recipe: both icons stay mounted and cross-fade with opacity, a scale from 0.25 to 1 and a `--blur-small` (2px) blur over `--duration-fast` (250ms) on ease-in-out. The fade switches off under reduced motion.

The theme itself changes with a ripple. `switchTheme()` in `src/lib/theme.ts` runs a view transition and reveals the new page snapshot through a feathered radial mask centred on the toggle (`--vt-x`, `--vt-y`). The mask is solid up to `--vt-r` minus `--vt-feather` (96px) and transparent at `--vt-r`, so the edge is soft. `--vt-r` is a registered `@property` length that animates from 0 to the farthest viewport corner plus the feather over 600ms on `cubic-bezier(0.22, 1, 0.36, 1)`. The revealed layer settles from `blur(6px) scale(1.012)` to `blur(0) scale(1)` over 520ms on the same curve, scaling around the click point, so it comes into focus a little behind the edge. Both animations are cancelled when the transition finishes.

While `data-vt="theme"` is set on the root, every element's own transition is off except the toggle's icons (`.theme-icon`), the page-slide animation is off, and the top bar and toast drop their view-transition names so the ripple passes over them too. The ripple is not a transitions-dev recipe, and its 600ms and 520ms are literals in `theme.ts` rather than duration tokens. Browsers without the API, and viewers who prefer reduced motion, switch instantly.

### Segmented tabs

Built on the transitions-dev Tabs sliding recipe. A Deep Desk Grey track with 3px padding holds 30px pill tabs in Lead Grey. A sheet-coloured pill with the tab pill shadow slides under the selected tab over 250ms on `cubic-bezier(0.22, 1, 0.36, 1)`, and the label turns ink. The country switch and the Inbox filters both use it. Reduced motion turns the slide off.

### Traced source

The signature component. The customer's message is split into plain text and marked phrases, one per draft line. A phrase and its draft line light together on hover, and a draft line also lights its phrase when it takes keyboard focus.

Unflagged phrases are invisible at rest and light with a 10% ink wash and a 2px ink underline. Flagged phrases rest in Amber Wash with a Signal Amber underline and light to Highlighter Amber with an Amber Ink underline. On the draft side, a lit unflagged line gets a 5% ink wash and a 1px inset ink ring, and a lit flagged line deepens to Highlighter Amber at 60%. Both sides change over 150ms, the source phrase on the smooth-out curve.

### Customer panel

A sheet above the source message on Review (D-029), shown only in a country with a CRM. The header row says Customer and carries a data tag naming the source, "Salesforce · simulated" or "Customer list export · simulated". The body uses the delivery field layout: Company with the person under it, and the site this order goes to with a map pin, its address and, in Pencil Grey, how the site was chosen. When the order does not say which site, the panel lists the sites on file instead. A footer line in Pencil Grey says the data is read only. An unknown sender reads "Unknown customer" in ink with one line of advice, and nothing turns amber, because the review does not wait on it.

When the delivery address is missing and the CRM knows the site, the amber address field offers a secondary button "Use the <site> address" above the text field. A person still clicks it, and the edit is audited like a typed address.

In the Inbox the second line of a row shows the CRM's company and site, or "Unknown customer". It wraps on a phone and truncates from 768px.

### Line table

Draft lines sit in a five-column grid: line number, the customer's words in quotation marks, the product name with its SKU in mono below, the quantity with its unit below, and an action cell. Settled lines stay in ink and grey with a pencil to edit them.

A flagged line becomes an Amber Wash panel with a Signal Amber dot and opens its resolve form inline: the flag hint in Amber Ink, product candidates, the Other product select, a quantity field and Confirm line. Once a person resolves it, the line shows a check, "Checked by" and their name in Confirmed Green.

The resolve form is a transitions-dev Accordion. It stays mounted on every editable line, grows open by animating its grid row from 0fr to 1fr while the content fades in from a 2px blur, and folds away once the line is confirmed. Both directions take 250ms on the smooth-out curve. While closed the content is inert, so it cannot take focus.

### Decision bar

A sheet-coloured 20px panel with the float shadow that closes the draft column. The left side shows the open-decision count in Amber Ink with a dot, over a Pencil Grey hint. The right side holds Reject (secondary) and Approve order (primary), which stays disabled while any decision is open. Choosing Reject swaps the bar for an inline form with an inset reason field and the danger button.

The count is a Number pop-in, and when the last decision closes the status line and its hint change with the transitions-dev Text states swap. The old text lifts 4px out of view with a 2px blur over 150ms, then the new text rises 4px into place, both on ease-in-out.

After a decision the bar becomes a plain sheet. An order a person approved shows a green check and its status, a rejected one shows Rejected in Reject Red with the reason below, and a structured order shows its status in ink with a Lead Grey note and no icon.

### Pick screen

The picker's screen in `src/screens/Pick.tsx`, in a column up to `max-w-xl`. One sheet holds the result panel, the viewfinder and the code field, a second sheet lists the order lines, and a sticky bar with the float shadow holds the whole-order count and Close order. Buttons on this screen stand 45px tall (`h-12`), because the phone is used one-handed on the warehouse floor.

The result panel shows the last scan: an icon and headline, the product name, then the scan count. A good scan stays plain, with a green check. Red and orange results keep their tint (`--color-bad-tint`, `--color-dup-tint`) and ink (`--color-bad`, `--color-dup-ink`) until the next scan, so a picker who looks up late still sees what happened. A short line in the list stays in ink, and a finished line turns green with a check.

Every scan also flashes the whole screen through `.scan-flash`, with `pointer-events: none` so it never blocks a tap. The flash starts at 88% opacity and fades on the smooth-out curve: `--flash-pass` (350ms) for green, `--flash-alert` (900ms) for red and orange, since a picker sees the green one twenty times per order. Under reduced motion each flash lasts 350ms and ends without a fade, because the colour is the signal. The element leaves the page when the animation ends, because iPhone Safari tints its toolbar from a fixed element at the screen edge, even a transparent one. Counts on this screen do not use the Number pop-in, because they change on every scan.

The viewfinder is `--color-viewfinder` with the video on top, white corner marks and a centre line (`.scan-guide`). Until the camera runs, the same area holds the Start scanning button on the ground colour.

Close order stays enabled while the order is short, as a secondary button, because the tap has to reach the API to be logged as a blocked attempt. It turns primary with a check when every counted line is full. A blocked close opens a modal built on the transitions-dev Modal recipe, aligned to the top on phones so the keyboard opens below its buttons. Short lines sit in Amber Wash with their count in Amber Ink, which fits the Open Decision Rule. Below them are an inset reason field and Close with this reason, disabled until the trimmed reason has 5 characters.

### Load screen

The loader's screen in `src/screens/Load.tsx`, at `#/load` and `#/load/:orderId`. The list uses the Pick list's rows and its 5-second poll, with the line count and status on the right. One order is a column up to `max-w-xl`: a sheet with the photo, a sheet with the lines and a sticky bar with the float shadow. Every action sits in that bar at every step, on 45px buttons: Take photo, then Retake and Send photo, then Back to the load list.

The photo frame keeps one height (`h-[44dvh]`, at least `min-h-56`) through all steps, so nothing jumps. It is inset 8px in the sheet, which keeps its 12px corners concentric with the sheet's 20px. Empty, it holds a drawn pallet between viewfinder corners (`PalletGuide`, authored SVG with a 1.5px stroke) and one line saying what the photo should show. While a photo is prepared it shows "Preparing photo…" as Shimmer text. The photo then arrives through the transitions-dev Skeleton reveal: both layers cross-fade with a 2px blur over 400ms on ease-in-out, and reduced motion switches the fade off. After sending, the same `<img>` moves its `src` to the stored file.

The photo goes through `src/lib/blurFaces.ts` before the frame shows it. A blurred face is a soft rectangle: the area is reduced to 6 pixels across and drawn back, which also works on iPhone Safari. A line below the frame says "3 faces blurred." or "No faces found." in Lead Grey, and until the photo is sent it also asks the loader to retake it if a face still shows. If `FACE_BLUR_READY` is set to false, a `--color-bad-tint` wash at the top of the sheet reads "Face blur not connected yet" in Reject Red with a warning triangle, and `faceNote()` in `src/lib/loadPhoto.ts` returns nothing, so no text can suggest a blur.

Errors use the same wash below the frame, with a circled X and `role="alert"`, and they stay until the next action. The bar then shows what can help: Take photo after a refused photo, Retake and Send again after a network or server failure, Back to the load list after a 409.

A saved photo shows a Success check and "Order N loaded" in Confirmed Green, because a person took and sent it. The check uses the toast's scaled values (8px bob, 4px blur), set on its parent. A line closed short shows picked over ordered with "Closed short" in ink and grey, and stays out of amber because the person who closed it has already decided.

### Overview

The supervisor's home in `src/screens/Overview.tsx`. The title block states the total errors blocked in the chosen country. Below it, one sheet holds a column per checkpoint, split by hairlines, with the count in the scan count size. Below 640px each checkpoint folds into a row with the count on the right. A checkpoint the country does not run, with nothing counted, is left out, and the space left over says which checkpoints the country runs.

The next row holds Overrides in 4 columns and Orders by status in 8. Orders by status is a one-series bar chart in Lead Grey: a 1px Edge baseline, bars about 8px thick with a 4px rounded end, and the count at the end of each row. The statuses keep the order an order moves through, with Rejected last, because that sequence means something and a ranking would lose it. Only the word Rejected takes a colour. Bars change width over `--duration-fast` on the smooth-out curve when the country changes.

The orders list uses the Inbox grid with a status word in place of the check column. Nothing on this page is amber, because the supervisor has no decision to make on these orders.

While another country loads, the old numbers stay in place at 60% opacity. When `GET /api/kpi` answers 404, the numbers come from `src/data/mockKpi.ts`: a banner row on a 6% ink wash at the top of the checkpoint sheet says "Sample data, waiting for /api/kpi", and the total, Overrides and Orders by status each carry a Sample tag. The orders list holds real data and carries no tag. Any other failure replaces the numbers with an error and Try again (D-021).

### Order timeline

The record of one order in `src/screens/Timeline.tsx`, read when a customer complains. Its two actions are logging a complaint and sending an order to the ERP again after a failed export.

A complaint (D-030) is a plain sheet at the top of the left column, above the override panel: "Customer complaint" with the time, the customer's words in quotation marks at 1.125rem, then how it came in and who logged it in Lead Grey. It is a fact about the order, not an open decision and not an error, so it uses no amber and no red. Below the panels, a secondary "Log a complaint" button opens an inset text field, a select for how it came in and a primary Save button. In the record the complaint is a plain row under Other events.

The override panel answers the question first: the checkpoint and time, the reason in quotation marks at 22px semibold, the person and role, then each short line with its count. It inverts the page like the toast, with an ink background, sheet-coloured text and a 70% detail line, on the sheet shadow with 20px corners. An override is settled, so the Open Decision Rule rules out amber. It is neither an error nor a confirmation, so red and green do not fit either, and the inversion gives it weight with no new hue. An order without an override shows a plain sheet that says so.

The record has one sheet per checkpoint, CP1 to CP3, then Other events for events with no checkpoint. A sheet shows when the country runs that checkpoint or when it holds events. A running checkpoint with no events yet says so in Pencil Grey, or says it was not reached when the order was rejected. The header shows the errors blocked there in Reject Red, counted as in D-019 so the orders of a country add up to its KPI number.

A row has the time in Pencil Grey, tabular because the times line up, then the event, then the person and role at the right. Below 640px the person and role move under the event. When a timeline spans several days, the first row of each day shows the date above the time. All good scans by one person become one count row, and a result that cannot be read is never counted in it. Wrong items, too many scans, blocked closes, refused loading photos and failed ERP exports use Reject Red with a circled X. Read twice uses `--color-dup-ink` with the repeat icon, as on the Pick screen. An automatic approval and a close with missing items stay in ink. The override row takes a 5% ink wash and a 1px inset ink ring, the same as a lit draft line, and is inset 0.5rem from the sheet edge.

A pallet photo is a 9rem by 6rem thumbnail with 12px corners and the photo outline, and it opens the full file in a new tab. A missing or broken file shows "Photo not available".

### Skeleton bars

The first load of the Overview numbers, a timeline and the orders shows `.t-skel-bar` placeholders on Deep Desk Grey, using the pulse from the transitions-dev Skeleton recipe (1000ms, ease-in-out, down to 50% opacity, looping until the data arrives). The recipe's cross-fade is left out, because a timeline's height is only known once it has loaded. Reduced motion stops the pulse.

### Order load states

`loadView()` in `src/lib/ordersLoad.ts` decides what a screen built on the order store may say, and `src/components/LoadStates.tsx` holds the pieces. A list with no rows reads as empty, and a missing order reads as not found, only after a load that worked.

During the first load, a list shows skeleton rows under its own column headers and a one-order screen shows a skeleton of its layout. The Inbox also holds back "No open decisions" and the To review count.

A failed load with nothing to show gets the same treatment as the Overview's numbers and the Timeline. A list shows a sheet with the title in Reject Red, the cause in Lead Grey and Try again. One order gets a page with the title, the cause and Try again. Both use `role="alert"`. Older data stays on screen when a reload fails, with a compact sheet above it that says "Could not refresh", the same title colour and Try again. That sheet uses `role="status"`, since a list that polls can stay in this state for long.

These states carry no amber, because nobody has a decision to make, and no toast, because a list's 5-second poll would repeat it. A load with no answer becomes a failure after 15 seconds.

Try again changes to "Trying…" through the Text states swap and stays disabled until the answer comes back, for at least 700 ms, because a failure with the API off returns within milliseconds and the press would seem to do nothing. Its minimum width holds both labels in both languages, and on the Pick and Load screens it stands 45px tall. A list that polls also recovers without the button.

### Number pop-in

Counts that change in place use the transitions-dev Number pop-in: the Inbox's "orders need a decision" count, the To review tab count, the decision bar's open count and the Overview's total, per-checkpoint and override counts. Each digit rises 8px out of a 2px blur over 500ms on the recipe's overshoot curve `cubic-bezier(0.34, 1.45, 0.64, 1)`. In a multi-digit number the last two digits start 70ms and 140ms late. Each counter remembers the last value it showed by id, so a count that changed while its screen was closed still pops on return, and a first render never animates. Figures stay tabular.

### Page transition

Route changes run through the View Transitions API with the transitions-dev Page side-by-side recipe. The old page fades out, sliding 8px and blurring 3px, while the new page slides 8px in from the other side, both over 250ms on the smooth-out curve. Opening a review, an order to pick or a timeline sets `data-nav="forward"` and the new page enters from the right. Any other route sets `data-nav="back"` and reverses the direction. The top bar and the toast carry their own view-transition names (through the `.vt-topbar` and `.vt-toast` classes) and do not animate, so they stay pinned while the page moves. Browsers without the API, and viewers who prefer reduced motion, get an instant swap.

### Shimmer row

While the AI reads a new message, its Inbox row shows "Reading message…" with the transitions-dev Shimmer text recipe. The text is Pencil Grey and an ink band sweeps across it every 2000ms on a linear curve. Reduced motion stops the sweep.

### Toast

Built on the transitions-dev Toast recipe and centred 1.5rem above the bottom of the viewport. The card inverts the page: an ink background with sheet-coloured text, 20px corners, 0.75rem by 1rem padding and the float shadow. In Slate it is ink-black with white text, and in Graphite it is near-white with dark text. A rejection shows a static circled X. A completed action shows the transitions-dev Success check, drawn fresh for each toast in the text colour: a 20px circle and tick whose strokes draw in over 500ms after an 80ms delay, while the icon fades in, turns from 80 degrees, clears a 4px blur and bobs up 8px. The bob uses the recipe's overshoot curve `cubic-bezier(0.34, 1.35, 0.64, 1)` and the rest use the smooth-out curve. The 8px bob and 4px blur are the recipe's badge values scaled down for a 20px icon. A medium title sits over a detail line at 70% opacity. It opens over 350ms and closes over 250ms on the smooth-out curve, rising 16px from 0.97 scale out of a 2px blur, and it dismisses itself after 4.2 seconds. These are the recipe's own values, and recipe values win over the 150 to 250 ms range used for ordinary state changes. It announces through a polite live region.

## Do's and Don'ts

### Do:

- Do keep confident AI output in ink and grey, and keep the amber family for lines, fields and counts where a decision is open.
- Do keep the primary button ink-black in Slate (near-white in Graphite) and the top bar in the ground colour.
- Do pair Confirmed Green with a check icon and keep it for outcomes a person settled. Keep Reject Red for rejection and errors.
- Do style components through role tokens (ink, sheet, primary, edge, amber, on-bad) so Slate and Graphite both restyle them.
- Do round sheets, the decision bar and the toast at 20px, nested elements at 12px, segmented tabs at the 48px pill radius and other controls fully.
- Do mark sample numbers on each block that shows them, and leave real data unmarked.
- Do separate sheets from the ground with `--shadow-sheet` and tone, and use `--shadow-float` only for the sticky decision bar and the toast.
- Do outline fields and secondary controls with the 1px Edge ring, and show focus as a 2px ink ring or outline.
- Do set SKUs, EANs and prompt versions in JetBrains Mono at 13px, and use tabular figures for numbers that line up in a column.
- Do keep state transitions to colour, opacity and shadow at `--duration-quick` (150ms) or `--duration-fast` (250ms), and take page changes, tabs, counters, accordions, text swaps, the success check, the toast, shimmer and the theme icon swap from their transitions-dev recipes and tokens. Where a recipe sets its own value, such as the toast's 350ms open or the overshoot curves of the number pop-in and the check bob, the recipe wins.
- Do switch off every recipe animation, the trace transition and the theme ripple under `prefers-reduced-motion: reduce`, as the build already does.
- Do make collapsed content inert, as the line decision accordion does.

### Don't:

- Don't put coloured status pills or KPI tiles on rows. A status is a word, with an amber dot only when a decision is open.
- Don't use amber for emphasis, branding or decoration.
- Don't give the top bar or any frame element a hue of its own.
- Don't use green for AI confidence or for anything no person confirmed.
- Don't hard-code a colour in a component.
- Don't give a sheet a CSS border. Its edge, where it has one, lives in the shadow token.
- Don't lift a sheet or panel with any shadow other than the sheet and float shadows.
- Don't set prose, quantities or dates in mono.
- Don't invent durations or easings outside the motion tokens.
