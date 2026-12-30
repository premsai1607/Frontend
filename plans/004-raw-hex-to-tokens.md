# 004: Replace raw hex in styles with `COLORS` tokens

Canon public-2026.11.06-1 · B-1 (detector 1.0.3, 293 findings)
**Blocking status:** none. Depends on 001, 002, 003 (run those first).

## Problem
293 raw hex values in style code, across 22 files under `Frontend/src`. Per file: HomeScreen 42, AddReminderScreen 36, ProfileScreen 35, SharedHubScreen 21, LoginScreen 19, FriendsScreen 18, AlarmCallScreen 18, ReminderDetailsSheet 14, RemindersScreen 13, UserSafetySheet 12, CalendarScreen 11, ConnectionsContext 10, ClockTimePicker 9, DateCalendarPicker 7, ForgotPasswordSheet 7, NotificationsContext 5, GlassTabBar 3, NotificationHeaderButton 1, UserAvatar 1, notifications/reminders.ts 1. (`api/reminders.ts` and `theme.ts` are handled by 001/002.)

## Target: exact mapping (case-insensitive match on the hex)
| Hex | Token |
|---|---|
| `#4F46E5` | `COLORS.brand` |
| `#4338CA` | `COLORS.brandDark` |
| `#6366F1` | `COLORS.brandLight` |
| `#EEF2FF` | `COLORS.brandSoft` |
| `#7C3AED` | `COLORS.violet` |
| `#0F172A` | `COLORS.inkStrong` |
| `#1E1B4B` | `COLORS.ink` |
| `#334155` | `COLORS.text` |
| `#475569` | `COLORS.textSecondary` |
| `#64748B` | `COLORS.muted` |
| `#94A3B8` | `COLORS.faint` |
| `#CBD5E1` | `COLORS.lineStrong` |
| `#E2E8F0` | `COLORS.line` |
| `#F1F5F9` | `COLORS.lineSoft` |
| `#F8FAFC` | `COLORS.surfaceSubtle` |
| `#FFFFFF` | `COLORS.surface` |
| `#F5F3FF` | `COLORS.background` |
| `#DC2626` | `COLORS.danger` |
| `#FEE2E2` | `COLORS.dangerSoft` |
| `#EF4444` | `COLORS.badge` |
| `#B45309` | `COLORS.warning` |
| `#FEF3C7` | `COLORS.warningSoft` |
| `#059669` | `COLORS.success` |
| `#DCFCE7` | `COLORS.successSoft` |

## Repo conventions
`import { FONTS } from '../theme';` already exists in each file; extend it to `import { COLORS, FONTS } from '../theme';`.

## Steps (one file at a time, in the order listed under Problem)
1. Replace each quoted hex from the table (`'#4F46E5'` or `"#4F46E5"`) with its token, without quotes, in `StyleSheet.create` blocks, `style={…}` props, `color=` props on `Ionicons`, `placeholderTextColor`, `shadowColor`, `colors=` props and colour fields in local maps.
2. Leave any hex **not** in the table unchanged and append it to a list at the end of this file under "Unmapped" with file:line.
3. Leave `rgba(...)` strings unchanged.
4. After each file: `cd Frontend && npx tsc --noEmit`.

## Scope bounds
Change only colour literals. No layout, size, font, copy or logic changes. Do not add new tokens; unmapped values go to the list.

## Verification
- `node <unslop skill>/scripts/detect.mjs Frontend/src --json` reports B-1 only for the values in "Unmapped".
- Screenshots of all 9 screens are pixel-identical before and after (the mapping is value-for-value).
- `npx tsc --noEmit` and `npx eslint --quiet` show no new errors.

## Unmapped
85 values with no matching token, left as they were (line, hex):

- `api/reminders.ts`: 38 `#F59E0B`, 39 `#10B981`
- `components/AlarmCallScreen.tsx`: 156 `#8B7CFF`, 156 `#6D5EF6`, 156 `#4ADE80`, 156 `#22C55E`, 167 `#FFF6FB`, 167 `#F4FBFA`, 182 `#6B7280`, 268 `#F7F5FF`, 278 `#DDD6FE`, 287 `#FBCFE8`, 297 `#99F6E4`, 307 `#E9D5FF`, 347 `#C4B5FD`, 365 `#FDE68A`, 368 `#D1FAE5`, 375 `#92400E`, 378 `#047857`, 382 `#111827`, 397 `#6B7280`, 419 `#1F2937`, 426 `#9CA3AF`, 434 `#E5E7EB`, 439 `#9CA3AF`, 470 `#5B4FE8`, 471 `#5B4FE8`, 474 `#111827`, 483 `#9CA3AF`, 530 `#22C55E`, 536 `#22C55E`, 545 `#4B5563`
- `context/ConnectionsContext.tsx`: 22 `#0284C7`, 22 `#E0F2FE`, 24 `#EC4899`, 24 `#FCE7F3`, 26 `#0F766E`, 26 `#CCFBF1`, 27 `#15803D`, 28 `#BE185D`, 28 `#FCE7F3`, 30 `#6D28D9`, 30 `#EDE9FE`
- `screens/AddReminderScreen.tsx`: 344 `#E0F2FE`, 347 `#0284C7`, 374 `#10B981`, 399 `#D97706`, 531 `#10B981`, 1191 `#6EE7B7`, 1262 `#E0E7FF`
- `screens/CalendarScreen.tsx`: 438 `#1E293B`
- `screens/HomeScreen.tsx`: 62 `#FCE7F3`, 63 `#BE185D`, 65 `#F59E0B`, 76 `#EDE9FE`, 77 `#6D28D9`, 79 `#F59E0B`, 90 `#E0F2FE`, 91 `#0284C7`, 106 `#15803D`, 108 `#10B981`, 694 `#8B5CF6`, 1342 `#FECACA`, 1343 `#FFFBFB`
- `screens/LoginScreen.tsx`: 379 `#10B981`, 856 `#FCA5A5`, 859 `#6EE7B7`, 876 `#C7D2FE`
- `screens/ProfileScreen.tsx`: 458 `#10B981`, 660 `#0284C7`, 660 `#E0F2FE`, 1187 `#FCA5A5`
- `screens/SharedHubScreen.tsx`: 427 `#16A34A`, 431 `#16A34A`, 627 `#EFF6FF`, 628 `#BFDBFE`, 631 `#2563EB`, 634 `#ECFDF5`, 635 `#A7F3D0`, 642 `#DDD6FE`, 648 `#FEF2F2`, 649 `#FECACA`, 693 `#FEF2F2`, 694 `#FECACA`
- `utils/sharedReminderItem.ts`: 42 `#F59E0B`
