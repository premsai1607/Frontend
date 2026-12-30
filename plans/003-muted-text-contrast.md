# 003: Faint grey is used for text it fails contrast for

Canon public-2026.11.06-1 · DEC-6 (judgement, hard)
**Blocking status:** TOUCHES-DS (adds a usage note to `COLORS.faint` in `theme.ts`). Not REQUIRES-APPROVAL. Depends on 001 (`textSecondary`).

## Problem
`#94A3B8` (`COLORS.faint`) on white measures **2.56:1**. WCAG needs 4.5:1 for regular text. It is used as the colour of real text:

| File:line | Style | Sits on |
|---|---|---|
| `screens/HomeScreen.tsx:1142` | `quickAddText` (label of the quick-add button) | white bar |
| `screens/HomeScreen.tsx:1175` | `groupCount` | app backdrop |
| `screens/HomeScreen.tsx:1441` | `cardTitleDone` | white card |
| `screens/RemindersScreen.tsx:561` | `cardTitleDone` | white card |
| `screens/FriendsScreen.tsx:530` | `sectionCount` | app backdrop |
| `screens/ProfileScreen.tsx:1162` | `versionText` | app backdrop |
| `screens/CalendarScreen.tsx:420` | `dayOfWeekText` | check |
| `screens/CalendarScreen.tsx:538` | `cardTitleCompleted` | white card |
| `context/NotificationsContext.tsx:244` | `cardTime` | check |
| `components/DateCalendarPicker.tsx:165` | `weekday` | check |
| `screens/AddReminderScreen.tsx` | `detailsOptional` (`"#94A3B8"`) | white card |

`#64748B` (`COLORS.muted`) gives 4.76:1 on white but only about 4.4:1 on the backdrop `#F5F3FF`. `#475569` gives about 7:1 on the backdrop.

## Target
- Text on white: `COLORS.muted` (`#64748B`).
- Text on the backdrop: `COLORS.textSecondary` (`#475569`).
- Rows marked "check": open the screen, find the background behind the text, and pick by those two rules.
- `COLORS.faint` stays for icons, placeholders (`placeholderTextColor`), chevrons and disabled controls only. Add the comment `// Not for text: 2.6:1 on white. Icons, placeholders, disabled only.` on the `faint` line in `theme.ts`.

## Steps
1. For each row, replace `color: '#94A3B8'` in that style with the target token (import `COLORS` from the file's theme path).
2. Add the comment to `theme.ts`.

## Scope bounds
Do not change `placeholderTextColor`, icon `color` props, or `ClockTimePicker.tsx:162` `digit` (unselected digits on the clock face are a picker affordance; leave it and list it as unchecked).

## Verification
- `grep -rn "#94A3B8" Frontend/src --include=*.tsx | grep -v placeholderTextColor | grep -v "size="` lists no text styles.
- Spot-check contrast with any WCAG checker on the Home screenshot: the quick-add label and group counts are ≥ 4.5:1.
