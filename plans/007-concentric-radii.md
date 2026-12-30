# 007: Nested corner radii on the Home hero and quick-add bar

Canon public-2026.11.06-1 · KR-1 (judgement, hard)
**Blocking status:** none.

## Problem
- `HomeScreen.tsx:1033` `heroCard`: `borderRadius: 26`, `padding: 22`. The stat tiles in its bottom corners (`heroStat`, `:1095`) have `borderRadius: 16`. Concentric would be 26 − 22 = 4.
- `HomeScreen.tsx:1120` `quickAdd`: `borderRadius: 20`, `paddingRight: 8`, `paddingVertical: 8`. Its button (`quickAddButton`, `:1144`) has `borderRadius: 14`. Concentric would be 20 − 8 = 12.

## Target
- `heroCard`: `borderRadius: 28`, `padding: 18`. `heroStat`: `borderRadius: 10` (28 − 18).
- `quickAddButton`: `borderRadius: 12`.

## Steps
1. Change the four values above.

## Scope bounds
Only these four properties.

## Verification
Screenshot Home with and without an incoming shared reminder. The tile corners now run parallel to the hero corners, and the hero content keeps its layout (18 px padding).
