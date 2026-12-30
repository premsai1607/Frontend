# 005: Buttons below the 44 px touch target

Canon public-2026.11.06-1 · KR-3 (judgement, hard)
**Blocking status:** none.

## Problem
- `Frontend/src/screens/HomeScreen.tsx:1235` `heroDecline` and `:1246` `heroAccept`: `paddingVertical: 8` with 13 px text, about 34 px tall. These are the Accept/Decline buttons for a friend's reminder on the Home hero.
- `Frontend/src/screens/SharedHubScreen.tsx:692` `actionBtn`: `paddingVertical: 9` plus a 1 px border, about 38 px tall. Used by Accept, Decline, Remind, WhatsApp and Done.

## Target
Add `minHeight: 44` and `justifyContent: 'center'` to `heroDecline`, `heroAccept` and `actionBtn`. Keep the existing padding. `heroDecline` also gets `alignItems: 'center'`.

## Repo conventions
`AddReminderScreen.tsx` `priorityPill` already uses `minHeight: 44`.

## Steps
1. Add the properties above to the three style objects.

## Scope bounds
No other style changes.

## Verification
Home with an incoming shared reminder, and the Shared screen Received tab: measure the buttons in a 390 px wide screenshot at DPR 2; each is ≥ 88 px tall in the image. Check that the hero card still fits its content without clipping.
