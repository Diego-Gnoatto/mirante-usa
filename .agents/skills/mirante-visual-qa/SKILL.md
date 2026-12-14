---
name: mirante-visual-qa
description: Cold-context visual QA protocol using ego-browser on free port >=4323 for MiranteUSA V2.1.
---

# Mirante Visual QA

1. **Port Check:** Probe a free port `>=4323` (never `4321`) before starting Astro dev/preview.
2. **Viewports:** Capture and inspect `375px` (mobile), `1280px` (laptop), and `1440px` (desktop) in `tmp/qa/`.
3. **Critical Flows:** Verify Homepage, `/universidade/[slug]?lens=parent`, `/universidades`, 3-Stage Diagnostic Wizard, AI Concierge drawer, `/privacidade`, `/termos`, and `/admin/dashboard` Podcast UTM rollups.
4. **Evidence Gate:** Read every screenshot with `read_file`, log zero console/network 500 errors, and write results to `tmp/qa/check.md`.
