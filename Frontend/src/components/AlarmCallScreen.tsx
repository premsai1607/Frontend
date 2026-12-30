import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COLORS, FONTS, CATEGORY_COLORS } from '../theme';
const SNOOZE_MINUTES = [5, 10, 30];

const CATEGORY_PILL: Record<string, { icon: keyof typeof Ionicons.glyphMap; bg: string; color: string }> = {
  Bills: { icon: 'flash', ...CATEGORY_COLORS.Bills },
  Personal: { icon: 'heart', ...CATEGORY_COLORS.Personal },
  Work: { icon: 'briefcase', ...CATEGORY_COLORS.Work },
  Health: { icon: 'medkit', ...CATEGORY_COLORS.Health },
  Recharge: { icon: 'phone-portrait', ...CATEGORY_COLORS.Recharge },
  Shopping: { icon: 'cart', ...CATEGORY_COLORS.Shopping },
};

type AlarmCallScreenProps = {
  title: string;
  time: string;
  category?: string;
  note?: string;
  onSnooze: (minutes: number) => Promise<void>;
  onDone: () => void;
  onDismiss: () => void;
};

const clockLabel = (from: number, minutes: number) =>
  new Date(from + minutes * 60 * 1000).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

const dueCaption = (time: string) => {
  const trimmed = time.trim();
  if (!trimmed) return 'Today';
  if (/today|tomorrow|yesterday|overdue|,/i.test(trimmed)) return trimmed;
  return `${trimmed} · Today`;
};

const wasDueCaption = (time: string) => {
  const trimmed = time.trim();
  if (!trimmed) return 'Was due today';
  if (/today|tomorrow|yesterday|overdue/i.test(trimmed)) {
    return `Was due ${trimmed.charAt(0).toLowerCase()}${trimmed.slice(1)}`;
  }
  return `Was due today at ${trimmed}`;
};

const cardShadow = Platform.select({
  web: { boxShadow: '0 18px 50px rgba(99, 102, 241, 0.14)' },
  default: {
    shadowColor: COLORS.brandLight,
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
});

export default function AlarmCallScreen({
  title,
  time,
  category,
  onSnooze,
  onDone,
  onDismiss,
}: AlarmCallScreenProps) {
  const insets = useSafeAreaInsets();
  const openedAt = useRef(Date.now()).current;
  const [snoozedFor, setSnoozedFor] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const glow = useRef(new Animated.Value(0.45)).current;
  const pill = category && category !== 'All' ? CATEGORY_PILL[category] : undefined;
  const ringingAgain = snoozedFor == null ? '' : clockLabel(openedAt, snoozedFor);

  useEffect(() => {
    if (snoozedFor != null) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 0.85, duration: 1100, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0.4, duration: 1100, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [glow, snoozedFor]);

  useEffect(() => {
    if (snoozedFor != null || Platform.OS === 'web') return;
    if (Platform.OS === 'android') {
      Vibration.vibrate([0, 700, 500, 700, 500, 900], true);
      return () => Vibration.cancel();
    }
    const id = setInterval(() => Vibration.vibrate(700), 1800);
    return () => {
      clearInterval(id);
      Vibration.cancel();
    };
  }, [snoozedFor]);

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
  }, []);

  const snooze = async (minutes: number) => {
    if (busy || snoozedFor === minutes) return;
    const previous = snoozedFor;
    setSnoozedFor(minutes);
    setBusy(true);
    try {
      await onSnooze(minutes);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    } catch {
      setSnoozedFor(previous);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.backdrop}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.blobTop} />
      <View pointerEvents="none" style={styles.blobLeft} />
      <View pointerEvents="none" style={styles.blobRight} />
      <View pointerEvents="none" style={styles.blobBottom} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.screen,
          { paddingTop: insets.top + 36, paddingBottom: insets.bottom + 28 },
        ]}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, cardShadow]}>
          <View style={styles.avatarWrap}>
            {snoozedFor == null && (
              <Animated.View pointerEvents="none" style={[styles.glow, { opacity: glow }]} />
            )}
            <LinearGradient
              colors={snoozedFor == null ? ['#8B7CFF', '#6D5EF6'] : ['#4ADE80', '#22C55E']}
              style={styles.avatar}
            >
              <Ionicons
                name={snoozedFor == null ? 'notifications-outline' : 'time-outline'}
                size={34}
                color={COLORS.surface}
              />
            </LinearGradient>
          </View>
          <LinearGradient
            colors={[COLORS.surface, '#FFF6FB', '#F4FBFA']}
            style={styles.cardFill}
          >
            <View style={[styles.badge, snoozedFor == null ? styles.dueBadge : styles.snoozedBadge]}>
              <Text style={[styles.badgeText, snoozedFor == null ? styles.dueBadgeText : styles.snoozedBadgeText]}>
                {snoozedFor == null ? 'Due now' : `Snoozed for ${snoozedFor} min`}
              </Text>
            </View>

            <Text style={styles.title}>
              {snoozedFor == null ? title : `Rings again at ${ringingAgain}`}
            </Text>

            {snoozedFor == null ? (
              <View style={styles.metaRow}>
                <Ionicons name="time-outline" size={16} color="#6B7280" />
                <Text style={styles.metaTime}>{dueCaption(time)}</Text>
                {!!pill && (
                  <View style={[styles.categoryPill, { backgroundColor: pill.bg }]}>
                    <Ionicons name={pill.icon} size={13} color={pill.color} />
                    <Text style={[styles.categoryText, { color: pill.color }]}>{category}</Text>
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.snoozedCopy}>
                <Text style={styles.snoozedTitle}>{title}</Text>
                <Text style={styles.wasDue}>{wasDueCaption(time)}</Text>
              </View>
            )}

            <View style={styles.divider} />
            <Text style={styles.snoozeLabel}>SNOOZE</Text>
            <View style={styles.snoozeRow}>
              {SNOOZE_MINUTES.map((minutes) => {
                const selected = snoozedFor === minutes;
                return (
                  <Pressable
                    key={minutes}
                    style={({ pressed }) => [
                      styles.snoozeChip,
                      selected && styles.snoozeChipSelected,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => snooze(minutes)}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={`Snooze ${minutes} minutes`}
                  >
                    <Text style={[styles.snoozeMinutes, selected && styles.snoozeMinutesSelected]}>
                      {minutes} min
                    </Text>
                    <Text style={[styles.snoozeClock, selected && styles.snoozeClockSelected]}>
                      {clockLabel(openedAt, minutes)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </LinearGradient>
        </View>

        <View style={styles.spacer} />

        <View style={styles.callRow}>
          <View style={styles.callAction}>
            <Pressable
              style={({ pressed }) => [styles.declineButton, pressed && styles.pressed]}
              onPress={onDismiss}
              accessibilityRole="button"
              accessibilityLabel="Dismiss reminder"
            >
              <Ionicons name="call" size={28} color={COLORS.surface} style={styles.declineIcon} />
            </Pressable>
            <Text style={styles.callLabel}>Dismiss</Text>
          </View>
          <View style={styles.callAction}>
            <Pressable
              style={({ pressed }) => [styles.answerButton, pressed && styles.pressed]}
              onPress={onDone}
              accessibilityRole="button"
              accessibilityLabel="Mark reminder done"
            >
              <Ionicons name="checkmark" size={32} color={COLORS.surface} />
            </Pressable>
            <Text style={styles.callLabel}>Done</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 80,
    backgroundColor: '#F7F5FF',
    alignItems: 'center',
  },
  blobTop: {
    position: 'absolute',
    top: -90,
    right: -70,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: '#DDD6FE',
  },
  blobLeft: {
    position: 'absolute',
    top: 280,
    left: -120,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: '#FBCFE8',
    opacity: 0.85,
  },
  blobRight: {
    position: 'absolute',
    bottom: -40,
    right: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: '#99F6E4',
    opacity: 0.8,
  },
  blobBottom: {
    position: 'absolute',
    bottom: 40,
    left: -70,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: '#E9D5FF',
    opacity: 0.9,
  },
  scroll: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 480 : '100%',
  },
  screen: {
    flexGrow: 1,
    paddingHorizontal: 22,
  },
  card: {
    position: 'relative',
    borderRadius: 32,
    backgroundColor: COLORS.surface,
    marginTop: 36,
  },
  cardFill: {
    borderRadius: 32,
    paddingHorizontal: 18,
    paddingTop: 58,
    paddingBottom: 22,
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarWrap: {
    position: 'absolute',
    top: -36,
    alignSelf: 'center',
    width: 92,
    height: 92,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: '#C4B5FD',
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: COLORS.surface,
  },
  badge: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  dueBadge: {
    backgroundColor: '#FDE68A',
  },
  snoozedBadge: {
    backgroundColor: '#D1FAE5',
  },
  badgeText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
  },
  dueBadgeText: {
    color: '#92400E',
  },
  snoozedBadgeText: {
    color: '#047857',
  },
  title: {
    marginTop: 16,
    color: '#111827',
    fontSize: 28,
    lineHeight: 34,
    fontFamily: FONTS.extrabold,
    textAlign: 'center',
  },
  metaRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaTime: {
    color: '#6B7280',
    fontSize: 15,
    fontFamily: FONTS.semibold,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  categoryText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
  },
  snoozedCopy: {
    marginTop: 12,
    alignItems: 'center',
    gap: 4,
  },
  snoozedTitle: {
    color: '#1F2937',
    fontSize: 16,
    lineHeight: 22,
    fontFamily: FONTS.semibold,
    textAlign: 'center',
  },
  wasDue: {
    color: '#9CA3AF',
    fontSize: 14,
    fontFamily: FONTS.medium,
    textAlign: 'center',
  },
  divider: {
    alignSelf: 'stretch',
    height: 1,
    backgroundColor: '#E5E7EB',
    marginTop: 20,
    marginBottom: 16,
  },
  snoozeLabel: {
    color: '#9CA3AF',
    fontSize: 12,
    fontFamily: FONTS.extrabold,
    letterSpacing: 1.8,
    marginBottom: 12,
  },
  snoozeRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 10,
  },
  snoozeChip: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.brandSoft,
    paddingVertical: 14,
    alignItems: 'center',
    ...Platform.select({
      web: { boxShadow: '0 8px 18px rgba(15, 23, 42, 0.06)' },
      default: {
        shadowColor: COLORS.inkStrong,
        shadowOpacity: 0.06,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 6 },
        elevation: 2,
      },
    }),
  },
  snoozeChipSelected: {
    backgroundColor: '#5B4FE8',
    borderColor: '#5B4FE8',
  },
  snoozeMinutes: {
    color: '#111827',
    fontSize: 16,
    fontFamily: FONTS.extrabold,
  },
  snoozeMinutesSelected: {
    color: COLORS.surface,
  },
  snoozeClock: {
    marginTop: 2,
    color: '#9CA3AF',
    fontSize: 13,
    fontFamily: FONTS.semibold,
  },
  snoozeClockSelected: {
    color: 'rgba(255,255,255,0.86)',
  },
  spacer: {
    flexGrow: 1,
    minHeight: 28,
  },
  callRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'flex-start',
    marginTop: 8,
  },
  callAction: {
    alignItems: 'center',
    gap: 10,
    width: 110,
  },
  declineButton: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: COLORS.badge,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: { boxShadow: '0 10px 24px rgba(239, 68, 68, 0.45)' },
      default: {
        shadowColor: COLORS.badge,
        shadowOpacity: 0.45,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
      },
    }),
  },
  declineIcon: {
    transform: [{ rotate: '135deg' }],
  },
  answerButton: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: { boxShadow: '0 10px 24px rgba(34, 197, 94, 0.45)' },
      default: {
        shadowColor: '#22C55E',
        shadowOpacity: 0.4,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
      },
    }),
  },
  callLabel: {
    color: '#4B5563',
    fontSize: 15,
    fontFamily: FONTS.semibold,
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.97 }],
  },
});
