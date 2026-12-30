# 011: Press feedback

Canon public-2026.11.06-1 · KR-10 (judgement, hard)
**Blocking status:** REQUIRES-APPROVAL. TOUCHES-DS under route A (new shared component).

## Decision for the owner (close before Step 1)
All buttons use React Native `TouchableOpacity` with `activeOpacity` 0.7–0.88: pressed buttons fade, they do not scale. KR-10 asks for `scale(0.96)`.
- **Route A: scale.** Create `Frontend/src/components/PressableScale.tsx`: `Pressable` + `Animated.Value`, scale to 0.96 on `onPressIn` and back to 1 on `onPressOut`, 120 ms timing, `useNativeDriver: true`. Use it for the primary actions only: Save reminder, Sign in, hero Accept/Decline, quick-add, FAB, reminder cards. Tradeoff: one more shared component, and a feel that differs from stock Android.
- **Route B: keep opacity.** Record in `theme.ts` a comment: `// Press feedback: TouchableOpacity fade, by owner decision <date>.` This makes it a sourced decision (Hard Rule 6) and closes the finding. Tradeoff: none functionally; the canon rule is overridden on purpose.

## Steps
Route A:
1. Write the component (with a `style` prop forwarded to the `Animated.View`).
2. Swap it in for the listed `TouchableOpacity` instances, keeping `onPress`, `disabled`, accessibility props and styles.

Route B:
1. Add the comment.

## Verification
Route A: on a device, press-and-hold each listed control and see it shrink and return. Rapid taps still fire `onPress` once each. `npx tsc --noEmit` passes.
