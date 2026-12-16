---
name: Superday
description: Offline interview-prep instrument for investment-banking candidates; dark, tooled, one ember mark per view.
colors:
  ember: "#f65a1a"
  spark: "#f7743f"
  ember-text: "#f4b8a1"
  ember-wash: "#402116"
  ink: "#0b0b0c"
  graphite: "#131315"
  panel-deep: "#0f0f10"
  slate: "#1b1b1d"
  filament: "#262628"
  bone: "#f2f2f3"
  ash: "#919192"
  grade-again: "#f0657a"
  grade-hard: "#e8ac4e"
  grade-good: "#5b9bff"
  grade-easy: "#38c98d"
typography:
  display:
    fontFamily: "Space Grotesk Variable, Inter Variable, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 1.2rem + 1.4vw, 2.5rem)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.015em"
  figure:
    fontFamily: "Space Grotesk Variable, Inter Variable, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Inter Variable, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
  body:
    fontFamily: "Inter Variable, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"kern\", \"cv11\", \"ss01\""
  button:
    fontFamily: "Inter Variable, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    letterSpacing: "0.06em"
  label:
    fontFamily: "JetBrains Mono Variable, ui-monospace, monospace"
    fontSize: "0.6875rem"
    fontWeight: 400
    letterSpacing: "0.14em"
  tag:
    fontFamily: "JetBrains Mono Variable, ui-monospace, monospace"
    fontSize: "0.625rem"
    fontWeight: 500
    letterSpacing: "0.14em"
  axis:
    fontFamily: "JetBrains Mono Variable, ui-monospace, monospace"
    fontSize: "10px"
    letterSpacing: "0.04em"
rounded:
  tag: "2px"
  sm: "2px"
  md: "3px"
  base: "4px"
  pill: "999px"
spacing:
  hairline: "1px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.ember}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.base}"
    height: "40px"
    padding: "0 16px"
  button-primary-hover:
    backgroundColor: "{colors.spark}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.bone}"
    typography: "{typography.button}"
    rounded: "{rounded.base}"
    height: "40px"
    padding: "0 16px"
  status-tag:
    backgroundColor: "transparent"
    textColor: "{colors.ash}"
    typography: "{typography.tag}"
    rounded: "{rounded.tag}"
    height: "22px"
    padding: "0 7px"
  panel:
    backgroundColor: "{colors.graphite}"
    rounded: "{rounded.base}"
    padding: "20px"
  panel-inset:
    backgroundColor: "{colors.slate}"
    rounded: "{rounded.base}"
  choice-option:
    backgroundColor: "{colors.slate}"
    textColor: "{colors.bone}"
    rounded: "{rounded.base}"
    padding: "14px 16px"
  rail-item:
    backgroundColor: "transparent"
    textColor: "{colors.ash}"
    rounded: "{rounded.sm}"
    height: "40px"
    padding: "0 12px"
  rail-item-active:
    backgroundColor: "{colors.slate}"
    textColor: "{colors.bone}"
  segmented-option-active:
    backgroundColor: "{colors.slate}"
    textColor: "{colors.bone}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    height: "28px"
    padding: "0 10px"
---

# Design System: Superday

## Overview

**Creative North Star: "The Tooled Instrument"**

Superday looks like a piece of dark, machined test equipment on a desk: an ink ground, graphite panels set into it, and 1px filament hairlines doing the work that shadows and glows do elsewhere. Nothing is lit from behind. The only colour that speaks is ember, and it speaks once per view, at the point where the learner should act next: the current bar in a trend, the active edge of the rail, the selected tab's underline, the recommended concept, the frontier of the Skill Tree, the one solid primary button.

The density is that of an analytics console. Figures are large and plain (Space Grotesk at 700), their units and axes are small mono annotations, and body copy is quiet Inter. Secondary series are drawn in ash, never in a second hue, so the eye goes to ember first and to the fixed grade colours only where right and wrong are being reported.

Every colour is derived at run time from four choices (background, panel, accent, text) in `src/lib/theme.ts`. Ember is the default preset; Emerald, Midnight blue, Violet, Amber, Graphite and Light are recolours of the same style, not different styles. Components therefore read theme tokens only, never literal colours. The app keeps its own name, Superday, and its own mark: a rising line cut in ink out of a solid accent tile.

**Key Characteristics:**
- Ink ground, graphite panels, slate insets; two surface steps and nothing more.
- 1px hairlines for all separation; no shadows, glows, gradients or halos.
- One 4px corner everywhere (2px on tags and small markers).
- One ember mark per view, pointing at where to act.
- Display figures in Space Grotesk, body in Inter, labels, units, axes and status in JetBrains Mono.
- Fixed grade colours for again / hard / good / easy, independent of the theme.

## Colors

A near-black neutral ramp with a single hot ember accent and four fixed semantic grade colours.

### Primary
- **Ember** (accent): the single accent. Solid fill only for a view's primary action and the logo tile; otherwise it appears as a mark: the 2px active edge on the rail, a tab's 2px underline, the current-period bar in a trend, the value tick on a meter, the Skill Tree frontier ring, the selected node edge, focus rings, the text caret and progress fills.
- **Spark** (accent hover): the solid primary button on hover. Derived as ember mixed 16% towards white (12% towards black on light themes).
- **Ember Text** (accent text): accent-tinted text where ember itself would be too loud on a dark ground. Derived as ember mixed 62% towards the text colour.
- **Ember Wash** (accent surface): the muted accent surface used by shadcn `accent` and sidebar-accent slots. Derived as panel mixed 20% towards ember.

### Neutral
- **Ink** (background): the page ground and the rail. Also the text colour on solid ember.
- **Graphite** (panel): every panel and card surface.
- **Panel Deep**: a step between ink and graphite (panel 55% towards background) for recessed page areas.
- **Slate** (inset): the second surface step inside a panel: choice options, inputs, the active rail item, the selected segmented option. Derived as panel 3.5% towards text.
- **Filament** (hairline): every border, divider, grid line, chart gridline and progress track. Derived as panel 8.5% towards text (12% on light themes). This is the system's only depth device.
- **Bone** (text): primary text and headline figures.
- **Ash** (muted text): secondary text, labels, axis ticks, inactive rail items, and secondary data series (non-current bars at 20% bone, self-rated trend lines). Derived as text 42% towards background.

### Semantic (fixed, not themed)
- **Again** (red-rose): wrong answers, "weak" mastery, falling deltas.
- **Hard** (amber): the "hard" grade and warnings.
- **Good** (blue): the "good" grade, "developing" mastery.
- **Easy** (green): right answers, "strong" mastery, rising deltas.

These four have a dark set (frontmatter values) and a darker light-background set (#c8294a, #a8650b, #1f5fd1, #0e7f55) chosen by `isLight(theme)`. They never follow the accent.

### Named Rules
**The One Mark Rule.** Each view has one ember mark that points at where to act. If two things on a screen are ember, one of them is wrong.

**The Ash, Not a Hue, Rule.** A second data series is drawn in ash (bone at reduced opacity or the muted foreground), never in a second accent colour.

**The Tokens Only Rule.** Components and stylesheets take colour from theme variables (`--primary`, `--card`, `--inset`, `--hairline`, `--accent-rgb`, `--text-rgb`, `--grade-*`), never literal hex or rgb, because Settings → Appearance recolours the whole app at run time. Alpha is applied to RGB triples: `rgb(var(--accent-rgb) / 0.45)`.

**The Fixed Verdict Rule.** Right and wrong always use the grade colours, whatever accent the learner picks, and never carry meaning by colour alone: levels and results are also written out.

## Typography

**Display Font:** Space Grotesk Variable (with Inter, system-ui)
**Body Font:** Inter Variable (with system-ui), features kern, cv11, ss01
**Label/Mono Font:** JetBrains Mono Variable (with ui-monospace)

**Character:** Space Grotesk gives the figures and page titles an engineered, stamped quality; Inter stays out of the way for reading; JetBrains Mono turns every unit, axis and tag into an instrument annotation. All three are self-hosted through `@fontsource-variable`.

### Hierarchy
- **Display** (700, clamp 1.75rem to 2.5rem, line-height 1.05, -0.015em, uppercase): page titles only, via the page-title class. Section headings within a page (for example "Concepts") use Space Grotesk 700 at 1.5rem, uppercase.
- **Figure** (700, 2.5rem on KPI cells, 3rem on the readiness meter, 1.5rem in the totals strip, 1.125rem in list rows, tabular numbers): the headline numbers. A trailing unit is set separately in mono at 0.75rem in ash.
- **Title** (Inter 600, 0.9375rem): panel titles, in sentence case.
- **Body** (Inter 400, 0.875rem to 0.9375rem, line-height 1.5): descriptions, list rows, answer options. Captions and sub-lines at 0.75rem in ash.
- **Label** (JetBrains Mono 400, 0.6875rem, 0.14em, uppercase, ash): field labels, timestamps, table column heads, segmented-control options (0.1em).
- **Tag** (JetBrains Mono 500, 0.625rem, 0.14em, uppercase): status tags and badges.
- **Axis** (JetBrains Mono, 10px, 0.04em): every text element inside a chart SVG.
- **Button** (Inter 600, 0.8125rem, 0.06em, uppercase): button labels.

### Named Rules
**The Capitals Have a Job Rule.** Uppercase belongs to page titles, buttons, mono labels and status tags. Panel titles and body stay sentence case, and long-label link buttons (practice links that carry a whole exercise name) drop to sentence case at normal tracking.

**The Annotation Rule.** Units, axes, timestamps and statuses are mono; the value they annotate is display or body. A figure and its unit never share a face.

## Layout

A fixed left menu and a main column. The menu is 224px wide (56px collapsed), full height on ink, divided from the page by one hairline. It is a table of buttons: a 56px header row with the logo and collapse button, then one row per page with Settings last; the rows share the window's height equally (36px minimum) and are divided by hairlines. Changing page slides the new page in from the direction of its row (down the menu: in from below; up: from above), 150ms out and 380ms in, with a fade under reduced motion. Long lists never grow the page: they open in a modal window (activity, all concepts) or show a page at a time with a pager and topic or date filters (History, exercise catalogues, 6 cards or 10 rows per page). The main column pads 24px top and bottom, clears the rail plus 40px on the left, and reserves a 68px right gutter so the help button never covers content. Study modes fill the window height exactly; other pages scroll.

The Dashboard is capped at 84rem and stacks sections 20px apart: title row, a KPI band, then two-column rows (main chart plus a 21rem side column, then even halves) with 16px gutters, collapsing to one column below the xl breakpoint. The KPI band is a single bordered block whose cells are separated by 1px gaps showing the hairline colour beneath (a hairline grid, not separate cards): 1 column, 2 at sm, 4 at xl. Panels pad 20px; a panel head runs edge to edge with a hairline under it. Lists inside panels are divided by hairlines, not spaced cards.

Density is high and intentional: information is allowed to be dense; decoration is not.

## Elevation & Depth

Flat. There are no drop shadows, glows, halos or gradients. Depth comes from two surface steps (graphite panel on ink, slate inset inside a panel) and the filament hairline around and between them. State is shown by changing a border colour (bone at 24 to 30% on hover, ember at 45 to 85% for selection) or by an inset 1px ember ring (`box-shadow: inset 0 0 0 1px var(--primary)`), which is a border, not a shadow. Menus and popovers use a slightly lifted surface (panel 5% towards text) with a hairline.

### Named Rules
**The Hairline Rule.** Separation is a 1px filament line. If something needs to stand out, change its border, not its shadow.

## Shapes

One corner language: 4px (`--radius`) on panels, buttons, inputs, options, nodes and the logo tile; 2px on status tags, choice markers, segmented options and rail items; 0 on progress tracks and chart bars, which are square-ended. Circles are reserved for data: Skill Tree bubbles and their progress rings, legend dots and the doughnut. Lines are square-capped in the logo; chart gridlines are 1px.

## Components

### Buttons
Tooled and plain: uppercase, tracked, 4px corners.
- **Shape:** 4px corners, 1px border.
- **Primary (solid):** ember fill, ink label, no border. Used once per view for that view's main action (start, resume, new question). Hover moves to spark.
- **Outline (default):** transparent with a hairline border and bone label. Hover adds a 6% wash of the tone and a 50% tone border. A grade-toned outline takes its label colour from the grade.
- **Active / Focus:** pressed shifts down 1px and scales to 0.985 (no movement under reduced motion); focus is a 2px ember outline offset 2px; disabled drops to 38% opacity. Keyboard hints inside a button are mono at 60% opacity.
- **Practice link:** an outline button in sentence case at normal tracking, label in bone and detail in ash; stacked variant puts the detail on a mono line.

### Status tags and badges
- **Style:** transparent, 1px border at 55% of the tag colour, mono 0.625rem uppercase at 0.14em, 22px high, 2px corners. Default colour is bone; level and readiness tags take the grade colour; an "Empty" or attention tag takes ember.

### Panels
- **Corner Style:** 4px.
- **Background:** graphite; insets in slate.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** 1px filament; an emphasised panel uses ember at 45%.
- **Internal Padding:** 20px; panel head 15px by 20px with a hairline beneath, title left, controls right.

### KPI cell
Label with a 16px line icon in ash, a 2.5rem Space Grotesk figure with its unit in mono, a mono delta coloured easy / again / ash by direction with a trend arrow, a caption, and an optional sparkline drawn only when there are three or more differing points.

### Charts
Hand-written SVG, no library. Gridlines are filament, axis text is mono in ash.
- **Bar trend:** one square bar per period in bone at 20% (42% on hover); only the current period is ember. The hovered or current value reads in mono at top right.
- **Meter (Gauge):** a large figure over a straight hairline scale with quarter ticks, a 3px ash fill to the value and a 2px ember tick at it.
- **Doughnut:** an 18px ring on a bone-8% track, segments in the grade colours with a 3px gap, a mono label and display figure in the centre.
- **Sparkline:** a 1.8px line, no area fill; ember for graded evidence, ash for self-rated.
- **Grouped bars:** this period in ember, the comparison period in filament.

### Inputs / Fields
- **Style:** slate fill, 1px filament border, 4px corners, tabular figures.
- **Focus:** the border turns ember; the caret is ember.
- **Edited / Invalid:** edited cells get an ember border at 65% and a 10% ember wash; invalid ones the again colour.

### Choice options
Slate rows with a hairline border, a 28px mono letter marker with 2px corners, and 15px body text. Hover lifts the border to bone 30%; selected is ember border at 85% with an 8% wash; after submitting, correct and wrong take the easy and again colours with a 12% wash, and the rest dim to 55%.

### Navigation
- **Rail:** ink column, 40px items with an 18px line icon and 0.875rem label in ash. Hover gives a slate fill and bone text. The active item has a slate fill, bone text at weight 500 and a 2px ember edge on its left. Collapsing narrows to icons only; the wordmark (logo plus "Superday" in Space Grotesk 700) shows only when open.
- **Tabs:** text tabs over a hairline; the selected or hovered tab gets a 2px ember underline.
- **Segmented control:** mono uppercase options in ash; the selected one gains a slate fill, a hairline border and bone text.

### Skill Tree
The tree sits straight on the page with no frame. Concepts are 60px circular bubbles with a 3px progress ring in the mastery colour (ash for not studied, again / good / easy for weak / developing / strong), a Space Grotesk percentage in the centre and a mono uppercase level beneath. Frontier concepts (next to unlock) get an ember ring track and ember level text; the active path is an ember dashed edge. Unlocking is the one authored moment: the edge draws itself, then the bubble grows in. Reduced motion replaces all of it with fades.

## Do's and Don'ts

### Do:
- **Do** take every colour from theme tokens so all seven presets recolour the screen correctly.
- **Do** separate surfaces with 1px filament hairlines and the graphite / slate surface steps.
- **Do** keep to one ember mark per view, and make solid ember the view's single primary action.
- **Do** draw secondary data in ash and current or recommended data in ember.
- **Do** set page titles in uppercase Space Grotesk 700, figures in Space Grotesk with tabular numbers, and units, axes, labels and tags in JetBrains Mono.
- **Do** use the fixed grade colours for right, wrong and mastery levels, with the level also written out.
- **Do** give every movement a reduced-motion fade.
- **Do** keep the Superday name and the ember-tile rising-line mark.

### Don't:
- **Don't** use drop shadows, glows, halos, blurred backdrops or gradient fills.
- **Don't** introduce a second accent hue for a second data series.
- **Don't** hard-code hex or rgb values in components or stylesheets.
- **Don't** round corners beyond 4px on rectangles.
- **Don't** make more than one button per view solid ember.
- **Don't** uppercase body copy, panel titles or long practice-link labels.
- **Don't** let the accent stand in for right or wrong; grade colours are fixed.
- **Don't** borrow another product's name, logo or branding from the mood references.
