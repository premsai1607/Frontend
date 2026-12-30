# 008: Title Case labels, buttons and alert titles

Canon public-2026.11.06-1 · ST-5 (judgement, soft)
**Blocking status:** none. Most of the app already uses sentence case ("New reminder", "Save reminder", "Remember me", "Forgot password?"), and Android's Material guidelines use sentence case too.

## Problem → target (file:line, current → new)
`Frontend/src/screens/AddReminderScreen.tsx`
- 735 `Repeat Schedule` → `Repeat schedule`
- 779 `Select Category` → `Select category`

`Frontend/src/screens/LoginScreen.tsx`
- 108 `'Missing Name'` → `'Missing name'`
- 112, 155 `'Invalid Username'` → `'Invalid username'`
- 124 `'Invalid Email'` → `'Invalid email'`
- 128, 139 `'Missing Fields'` → `'Missing fields'`
- 319 `Full Name` → `Full name`
- 419 `Email Address` → `Email address`
- 537 `Confirm Password` → `Confirm password`
- every visible `Sign In` / `Sign Up` (`grep -n "Sign In\|Sign Up" LoginScreen.tsx`; 605, 639 and the tab labels) → `Sign in` / `Sign up`

`Frontend/src/screens/ProfileScreen.tsx`
- 242 `'Missing Name'` → `'Missing name'`; 247 `'Invalid Username'` → `'Invalid username'`
- 402, 653 `Edit Profile` → `Edit profile`
- 423 `Full Name` → `Full name`
- 493 `Save Changes` → `Save changes`
- 561 `Change Password` → `Change password`
- 583, 655 `Blocked People` → `Blocked people`
- 660 `Contact Support` → `Contact support`
- 665 `Privacy Policy` → `Privacy policy`
- 684, 804 `Log Out` → `Log out`
- 693 `Delete Account` → `Delete account`
- 734 `Profile Photo` → `Profile photo`
- 647 `'Yaad User'` → `'Yaad user'`

`Frontend/src/screens/SharedHubScreen.tsx`
- `'WhatsApp Not Available'` → `'WhatsApp not available'`

## Steps
1. Change each string in place. Only the visible text; leave identifiers and keys.
2. Also update `Frontend/src/constants/legal.ts` and `SECURITY_AND_RELEASE.md` only where they quote one of these labels (for example "Profile → Delete Account").

## Scope bounds
Proper names stay capitalised (Yaad, WhatsApp, UPI). Do not touch uppercase-transformed labels (plan 009).

## Verification
Re-run `grep -rnoE "(>|'|\")([A-Z][a-z]+ ){1,3}[A-Z][a-z]+(<|'|\")" Frontend/src/screens Frontend/src/components`; only proper names and demo data (`'Call Mom'` in the unused `DEFAULT_HOME_REMINDERS`) remain.
