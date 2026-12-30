# 002: One source for the category colours and icons

Canon public-2026.11.06-1 · B-1 (detector 1.0.3), US-004 (process)
**Blocking status:** TOUCHES-DS (`Frontend/src/theme.ts`). Not REQUIRES-APPROVAL.

## Problem
The same category → colour map is copied five times:
- `Frontend/src/api/reminders.ts:27-32` (`Bills: { bg: '#FEF3C7', color: '#B45309', icon: 'flash' }` …)
- `Frontend/src/screens/AddReminderScreen.tsx:~44-50`
- `Frontend/src/components/ReminderDetailsSheet.tsx:~19-25`
- `Frontend/src/components/AlarmCallScreen.tsx:~22-28`
- `Frontend/src/screens/HomeScreen.tsx:129` `CATEGORY_MAP`, which is **unused** (eslint: `'CATEGORY_MAP' is assigned a value but never used`)

The copies use different icon names for the same category (`phone-portrait-outline` vs `phone-portrait`).

## Target
In `Frontend/src/theme.ts`, add:
```ts
export const CATEGORY_COLORS = {
  Bills: { bg: '#FEF3C7', color: '#B45309' },
  Personal: { bg: '#FCE7F3', color: '#BE185D' },
  Work: { bg: '#EDE9FE', color: '#6D28D9' },
  Health: { bg: '#CCFBF1', color: '#0F766E' },
  Recharge: { bg: '#E0F2FE', color: '#0284C7' },
  Shopping: { bg: '#DCFCE7', color: '#15803D' },
} as const;
```
Each existing map keeps its own `icon` field (outline vs filled is a per-screen choice) but takes `bg` and `color` from `CATEGORY_COLORS[name]`.

## Steps
1. Copy the hex values for each category from `api/reminders.ts:27-32` into `CATEGORY_COLORS` (the values above). If a copy has a different hex for a category, stop and report it; do not pick one.
2. In each of the four live maps, replace `bg: '#…', color: '#…'` with `...CATEGORY_COLORS.<Name>`, keeping `icon`.
3. Delete `CATEGORY_MAP` from `HomeScreen.tsx` (the `const CATEGORY_MAP …` block that ends at its closing `};`).
4. Add the import to each changed file, next to its existing `../theme` import.

## Scope bounds
Do not change category names, the icons, or any other style.

## Verification
- `npx tsc --noEmit` passes, and `grep -rn "Recharge: {" Frontend/src` shows `bg`/`color` only in `theme.ts`.
- Visual: Home, Reminders, the details sheet and the alarm screen show the same category colours as before.
