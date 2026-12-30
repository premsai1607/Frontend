# 006: Emoji in headings

Canon public-2026.11.06-1 · ST-11 (judgement, hard)
**Blocking status:** none.

## Problem
- `Frontend/src/screens/HomeScreen.tsx:465`: `Hi, {firstName} 👋` (the screen's main heading)
- `Frontend/src/screens/HomeScreen.tsx:663`: `Welcome, {user.name.split(' ')[0]} 👋` (welcome card title)

## Target
`Hi, {firstName}` and `Welcome, {firstName}`. The second also switches to the existing `firstName` variable, which already handles a missing name.

## Steps
1. Delete ` 👋` from both lines.
2. On line 663 replace `{user.name.split(' ')[0]}` with `{firstName}`.

## Scope bounds
No other copy changes.

## Verification
`grep -n "👋" Frontend/src -r` returns nothing. The Home header still fits on one line at 390 px.
