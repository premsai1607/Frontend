# 001: Complete the colour and gradient tokens in `theme.ts`

Canon public-2026.11.06-1 (checksum 2ff9cedd…ab78f) · rules B-1 (detector 1.0.3), DEC-9 (judgement), US-004 (process)
**Blocking status:** TOUCHES-DS (`Frontend/src/theme.ts`). Not REQUIRES-APPROVAL.

## Problem
`Frontend/src/theme.ts` defines `COLORS`, but **no file uses it**: `grep -rn "COLORS\." Frontend/src` returns 0 hits. The detector finds 293 raw hex values in styles (B-1) across 22 files. The most frequent colours that have no token yet:

| Hex | Uses | Role seen in code |
|---|---|---|
| `#0F172A` | 43 | headings, titles (a second "ink" beside `COLORS.ink` `#1E1B4B`) |
| `#6366F1` | 35 | lighter brand (icons, gradient stop) |
| `#EF4444` | 19 | badge/notification red |
| `#CBD5E1` | 17 | strong border, empty checkbox |
| `#F1F5F9` | 16 | soft divider |
| `#F8FAFC` | 11 | subtle surface |
| `#475569` | 11 | secondary text |

The brand gradient is written three different ways, and so is the backdrop:
- `['#4F46E5','#6366F1','#8B5CF6']`: `HomeScreen.tsx:483`, `ProfileScreen.tsx:635`, `components/UserAvatar.tsx:27`
- `['#6366F1','#4F46E5','#7C3AED']`: `HomeScreen.tsx:742`, `ProfileScreen.tsx:485`, `ProfileScreen.tsx:553`
- `['#6366F1','#7C3AED']`: `HomeScreen.tsx:608`
- Backdrop `['#F5F3FF','#EEF2FF','#F0FDFA']`: Home 435, AddReminder 235, Calendar 72, Login 649, Profile 704, Reminders 94
- Backdrop `['#EEF2FF','#F5F3FF','#ECFEFF']`: Friends 201, SharedHub 189

The app logo (`Frontend/assets/brand/yaad-logo.svg`) uses `#6366F1 → #4F46E5 → #7C3AED`, which makes that order the sourced brand gradient.

## Target
Add these keys to the existing `COLORS` object, after `violet`, without changing any existing value:
```ts
  brandLight: '#6366F1',
  inkStrong: '#0F172A',
  textSecondary: '#475569',
  lineStrong: '#CBD5E1',
  lineSoft: '#F1F5F9',
  surfaceSubtle: '#F8FAFC',
  badge: '#EF4444',
```
Add, under `COLORS`:
```ts
/** Brand gradient, same stops as the app logo. Use with expo-linear-gradient. */
export const GRADIENTS = {
  brand: ['#6366F1', '#4F46E5', '#7C3AED'],
  backdrop: ['#F5F3FF', '#EEF2FF', '#F0FDFA'],
} as const;
```
Make `PRIORITY_STYLES` read from `COLORS`:
`High: { color: COLORS.danger, bg: COLORS.dangerSoft, label: 'High' }`, Medium → `COLORS.warning`/`COLORS.warningSoft`, Low → `COLORS.success`/`COLORS.successSoft`.

## Repo conventions
Tokens live only in `Frontend/src/theme.ts` and are imported relatively (`import { FONTS } from '../theme';` in `screens/HomeScreen.tsx`). Keys are camelCase, objects end `as const`.

## Steps
1. Open `Frontend/src/theme.ts`. Insert the seven `COLORS` keys listed in Target after the line `  violet: '#7C3AED',`.
2. Insert the `GRADIENTS` block after the closing `} as const;` of `COLORS`.
3. Replace the three `PRIORITY_STYLES` lines as described in Target.
4. Replace every `colors={[...]}` listed under Problem with `colors={GRADIENTS.brand}` (the three brand variants) or `colors={GRADIENTS.backdrop}` (both backdrop variants). Add `GRADIENTS` to that file's existing `../theme` import, or `../../theme`… use the same relative path the file already uses for `FONTS`. `components/UserAvatar.tsx` imports from `'../theme'`.
5. If TypeScript rejects a readonly tuple for `colors`, write `colors={[...GRADIENTS.brand]}`.

## Scope bounds
Do not touch `components/AlarmCallScreen.tsx:167` (its own alarm gradient). Do not replace raw hex in styles; that is plan 004. Do not rename or remove existing keys.

## Verification
- `cd Frontend && npx tsc --noEmit` passes.
- `grep -rn "colors={\[" Frontend/src` lists only `AlarmCallScreen.tsx`.
- Visual: the Home hero, FAB, quick-add button, Profile header and buttons, and the avatar fallback now share one gradient. The Home hero changes stop order slightly (it starts lighter). Compare before/after screenshots of Home and Profile.
- Uncovered: on-device Android rendering.
