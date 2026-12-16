---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: []
---

# App shell and every study screen

Scope: the whole Superday app (shell, Dashboard, study modes, Skill Tree, History, Settings). Mode: Operate.
Audience and job: IB candidates practising alone at a desk; find what to practise, practise it, see evidence.
Constraints: offline (self-hosted fonts only), theme tokens only so Settings → Appearance can recolour, presets kept as recolours of this style, own name and logo restyled.

## Direction contract

THESIS: A tooled, industrial dark instrument for interview prep. It refuses the glowing neon-on-black dashboard: no halos, no gradients, depth from hairlines and two surface steps only.

OWN-WORLD: Ink #0B0B0C ground, graphite #131315 panels, slate #1B1B1E insets, filament #26262A hairlines, bone #F2F2F3 text, ash #8B8B92 secondary, ember #F65A1A as the single accent (spark #FF7A38 hover). Space Grotesk 700 display and figures, Inter body, JetBrains Mono for field labels, units, timestamps and status badges. 4px radius. Uppercase tracked labels on buttons and badges only.

STORY: The learner sees at once what to practise next, practises with no visual noise, and reads their progress as plain figures.

FIRST VIEWPORT: Left rail on ink with hairline divider, active item marked by an ember edge. Dashboard: large display title, a row of KPI cells divided by hairlines inside one panel, mastery chart with neutral bars and the current period in ember, then the next-practice panel with a solid ember primary button.

FORM: Pinned whole by the user's reference images. seed: none (pinned). Quoted: "use these images to revamp the app's ui" (ink canvas, hairline grids, single ember accent, Space Grotesk / Inter / JetBrains Mono, 4px radius).

Signature move: one ember mark per view points at where to act (the current bar, the active tab underline, the recommended concept, the Skill Tree frontier).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
