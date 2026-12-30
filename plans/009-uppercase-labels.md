# 009: Tracked all-caps labels without a design-system style

Canon public-2026.11.06-1 · ST-5 (judgement, soft), DEC-7 (judgement)
**Blocking status:** REQUIRES-APPROVAL. TOUCHES-DS if route A is chosen.

## Decision for the owner (close before Step 1)
Six styles set `textTransform: 'uppercase'` with letter-spacing, but `theme.ts` has no label style, so each screen reinvents it:
- `screens/HomeScreen.tsx:1166` `groupTitle` (OVERDUE / TODAY list headings)
- `screens/HomeScreen.tsx:1599` `modalFieldLabel`
- `screens/LoginScreen.tsx:854` `inputLabel` (USERNAME OR EMAIL, PASSWORD)
- `screens/ProfileScreen.tsx:1089` `sectionTitle`; `:1190` `inputLabel`
- `screens/FriendsScreen.tsx:522` `sectionTitle`

- **Route A: keep caps, make it a system style.** Add `export const TYPE = { label: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.8, textTransform: 'uppercase', color: COLORS.textSecondary } } as const;` to `theme.ts` and spread `...TYPE.label` into the six styles in place of their own font/size/spacing/transform/colour. Keeps today's look and makes it consistent. Tradeoff: caps are slower to read and give every section the same loud label.
- **Route B: sentence case.** Remove `textTransform` and `letterSpacing` from the six styles and set `fontSize: 13`, `fontFamily: FONTS.semibold`, `color: COLORS.textSecondary`. Quieter, matches the rest of the copy. Tradeoff: a visible change on four screens.

## Steps (after the decision)
1. Apply the chosen route to the six styles listed.
2. Route A only: add `TYPE` to `theme.ts` and its import to the four files.

## Scope bounds
The status chips in `SharedHubScreen.tsx` (NEW / WAITING) are separate badges; leave them.

## Verification
Screenshots of Home, Login, Profile and Friends: the six labels look identical to each other. With `TYPE.label` (route A), `grep -rn "textTransform: 'uppercase'" Frontend/src` shows only `theme.ts`.
