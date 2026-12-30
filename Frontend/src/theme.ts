import { Platform } from 'react-native';

/**
 * Design tokens shared by every screen.
 *
 * Fonts: Android cannot pick a weight of a custom font from `fontWeight`, so every weight
 * is its own family. Use `FONTS.bold` etc. instead of `fontWeight`.
 *
 * Press feedback: TouchableOpacity fade, by owner decision 2026-12-30 (unslop plan 011).
 */
export const FONTS = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export const COLORS = {
  brand: '#4F46E5',
  brandDark: '#4338CA',
  brandSoft: '#EEF2FF',
  violet: '#7C3AED',
  brandLight: '#6366F1',
  inkStrong: '#0F172A',
  textSecondary: '#475569',
  lineStrong: '#CBD5E1',
  lineSoft: '#F1F5F9',
  surfaceSubtle: '#F8FAFC',
  badge: '#EF4444',
  ink: '#1E1B4B',
  text: '#334155',
  muted: '#64748B',
  faint: '#94A3B8', // Not for text: 2.6:1 on white. Icons, placeholders, disabled only.
  line: '#E2E8F0',
  surface: '#FFFFFF',
  background: '#F5F3FF',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  success: '#059669',
  successSoft: '#DCFCE7',
} as const;

/** Brand gradient, same stops as the app logo. Use with expo-linear-gradient. */
export const GRADIENTS = {
  brand: ['#6366F1', '#4F46E5', '#7C3AED'],
  backdrop: ['#F5F3FF', '#EEF2FF', '#F0FDFA'],
} as const;

export const PRIORITY_STYLES = {
  High: { color: COLORS.danger, bg: COLORS.dangerSoft, label: 'High' },
  Medium: { color: COLORS.warning, bg: COLORS.warningSoft, label: 'Medium' },
  Low: { color: COLORS.success, bg: COLORS.successSoft, label: 'Low' },
} as const;

export const CATEGORY_COLORS = {
  Bills: { bg: '#FEF3C7', color: '#B45309' },
  Personal: { bg: '#FCE7F3', color: '#BE185D' },
  Work: { bg: '#EDE9FE', color: '#6D28D9' },
  Health: { bg: '#CCFBF1', color: '#0F766E' },
  Recharge: { bg: '#E0F2FE', color: '#0284C7' },
  Shopping: { bg: '#DCFCE7', color: '#15803D' },
} as const;

/** Small all-caps label above a group or a form field. */
export const TYPE = {
  label: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
  },
} as const;

/** Shadow for cards that sit on the backdrop. */
export const SHADOWS = {
  card:
    Platform.OS === 'web'
      ? { boxShadow: '0 4px 10px rgba(79, 70, 229, 0.06)' }
      : {
          shadowColor: COLORS.brand,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.06,
          shadowRadius: 10,
          elevation: 2,
        },
} as const;

/** Soft background circles behind a screen. Spread into an absolutely positioned View. */
export const DECOR = {
  blobViolet: {
    position: 'absolute',
    top: -40,
    right: -30,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(139, 92, 246, 0.12)',
  },
  blobCyan: {
    position: 'absolute',
    top: '38%',
    left: -60,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(6, 182, 212, 0.07)',
  },
  blobPurple: {
    position: 'absolute',
    bottom: 80,
    right: -40,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(168, 85, 247, 0.08)',
  },
} as const;
