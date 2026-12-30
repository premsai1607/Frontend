# 010: Decorative blobs, glows, and shadows on non-layer surfaces

Canon public-2026.11.06-1 · DEC-9, DEC-4, DEC-3, DEC-1 (judgement, hard)
**Blocking status:** REQUIRES-APPROVAL. TOUCHES-DS (`theme.ts`) under route A.

## Decision for the owner (close before Step 1)
**What's there now:**
- **Blurred circles behind every screen.** For example `HomeScreen.tsx:974/983/992` `ambientBlob*` and `AddReminderScreen.tsx:902/912` `ambient*`.
- **Glow circles plus a large faint icon inside the hero.** `HomeScreen.tsx:1044/1053` `heroGlowOne/Two`, `:1084` `heroWatermark`.
- **Soft shadows on flat things that are not layers.** Home: `quickAdd` (:1120), `welcomeCard` (:1301), `reminderCard` (:1394). Add Reminder: every section card, `mainInputCard` (:1037), `settingsCard` (:1083), `detailsCard` (:949), `assigneeCard` (:1140), shadows at :940/:1044/:1092/:1148.
- **Every section of the Add Reminder form is a card.**

None of this is defined in the design system. The brand gradient is (plan 001).

- **Route A: keep the look, move it into the system.** In `theme.ts` add:
  - `SHADOWS.card`: the `rgba(79,70,229,0.06)`, y 4, blur 10 recipe already in `reminderCard`.
  - `DECOR.blob`: the three blob sizes and colours.

  Then replace each copy with the token, so the look is the same everywhere, changeable in one place. Tradeoff: the generic "pastel glass" feel stays.
- **Route B: strip to structure.**
  - Delete the ambient blobs, the hero glows and the watermark.
  - Remove the shadow from `quickAdd`, `welcomeCard` and the Add Reminder section cards, keeping their white background.
  - Keep shadows only on real layers: the hero, the FAB, the tab bar, sheets and modals.
  - Reminder cards keep a shadow: they are tappable objects with their own state.

  Tradeoff: a calmer, more native look, visibly different from the screens approved earlier.

## Steps (after the decision)
Route A:
1. Add `SHADOWS` and `DECOR` to `theme.ts`.
2. Replace each listed style with a spread of the token.

Route B:
1. Delete the listed blob/glow/watermark views and their styles.
2. Remove the shadow properties from the listed non-layer styles. Remove both the `Platform.OS === 'web'` `boxShadow` branch and the native `shadow*`/`elevation` keys.

## Scope bounds
Do not touch the hero gradient itself, the tab bar blur, sheets/modals, or `AlarmCallScreen` (its pulsing glow is the alarm signal).

## Verification
Before/after screenshots of all 9 screens; the owner compares them. Route B: `grep -n "ambient\|heroGlow\|heroWatermark" Frontend/src -r` returns nothing.
