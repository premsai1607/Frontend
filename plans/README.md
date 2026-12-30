# unslop fix plans: Yaad mobile app (`Frontend/src`)

**Audit run:** 2026-12-30.
- **Canon:** `public-2026.11.06-1`, checksum `2ff9cedd3abd8868acb8ea7c4fffa3b32cd6ed6971788ad3aca4a1a8d19ab78f`.
- **Source:** remote endpoint `https://oleg.design/unslop/mcp`.
- **Topics requested:** copy, interface, process (62,724 bytes received, the full canon).
- **Routing record:** [canon-route.json](canon-route.json).
- **Detector:** unslop 1.0.3, no canon bindings. That makes its B-1 results detector findings, not a canon-based pass. Every canon rule was checked by judgement.

Run the design-system plans first, because the screens pull from them. Execute one plan at a time with `unslop execute plans/NNN-….md`.

| # | Plan | Rule(s) | Flags | Status |
|---|---|---|---|---|
| 001 | [Colour and gradient tokens](001-color-and-gradient-tokens.md) | B-1, DEC-9 | TOUCHES-DS | done 2026-12-30 |
| 002 | [Category colours, one source](002-category-styles-single-source.md) | B-1 | TOUCHES-DS | done 2026-12-30 |
| 003 | [Muted text contrast](003-muted-text-contrast.md) | DEC-6 | TOUCHES-DS | done 2026-12-30 |
| 004 | [Raw hex → tokens](004-raw-hex-to-tokens.md) | B-1 | — | done 2026-12-30 |
| 005 | [Touch targets](005-touch-targets.md) | KR-3 | — | done 2026-12-30 |
| 006 | [Emoji in headings](006-emoji-in-headings.md) | ST-11 | — | done 2026-12-30 |
| 007 | [Concentric radii](007-concentric-radii.md) | KR-1 | — | done 2026-12-30 |
| 008 | [Sentence case](008-sentence-case.md) | ST-5 | — | done 2026-12-30 |
| 009 | [All-caps labels](009-uppercase-labels.md) | ST-5, DEC-7 | **REQUIRES-APPROVAL**, TOUCHES-DS (route A) | done 2026-12-30 (route A) |
| 010 | [Decorative surfaces](010-decorative-surfaces.md) | DEC-9, DEC-4, DEC-3, DEC-1 | **REQUIRES-APPROVAL**, TOUCHES-DS (route A) | done 2026-12-30 (route A) |
| 011 | [Press feedback](011-press-feedback.md) | KR-10 | **REQUIRES-APPROVAL**, TOUCHES-DS (route A) | done 2026-12-30 (route B) |

Executed plans get a git commit stamp here. The project is not a git repository yet, so no stamps exist.

## Checked and found clean
- **ST-1, KR-11 (icons):** every icon comes from Ionicons. Tab icons switch between filled and outline only to show the selected state.
- **ST-13 (logo):** the logo comes from a real file, `assets/brand/yaad-logo.svg` → `icon.png`.
- **KR-15 (entrance animations):** the only looping animation is the alarm glow, which is intentional.
- **XP-18 (text on colour):** hero text uses white at reduced opacity, not grey.
- **DEC-8 (feature grids):** the three hero stat tiles are equal-weight numbers with no icons. Reminder rows are a list, not a feature grid.
- **Copy rules:**
  - DEC-5, LK-01: no invented proof, metrics or urgency.
  - XP-33: no placeholder text left in the UI.
  - KR-20: dates are shown in plain language.
  - US-009, XP-34: no build or service notes shown on screen.
- **Not applicable:**
  - XP-22a/22b/23: no comparisons with other products.
  - KR-18: no scripted smooth scrolling.
  - KR-19, TY-1: no monospace or tabular numbers.
  - J-12, XP-31: no disclosures or prose lists.
  - KR-8, KR-9: no font-smoothing rules or outlined images.
  - ST-2: no AI features.
  - C-11: no all-caps display pages.

## Not checked
- **ST-3 (near-touching edges) and ST-4 (layout jumps):** these need measured frames of every state.
- **KR-4 (optical centering):** checked by eye on screenshots only.
- **KR-13, KR-16 (motion timing):** only the hero page-turn animation was seen.
- **Screens with no screenshots taken:** Calendar, Friends, Profile and the Alarm screen.
- **On-device Android rendering.**
- **The `admin/` web panel:** it was not part of this run.
