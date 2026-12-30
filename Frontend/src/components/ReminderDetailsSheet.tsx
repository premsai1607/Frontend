import React from 'react';
import {
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ReminderCategory, ReminderItem } from '../types/reminder';

import { COLORS, FONTS, CATEGORY_COLORS } from '../theme';
const CATEGORY_STYLE: Record<
  ReminderCategory,
  { icon: keyof typeof Ionicons.glyphMap; bg: string; color: string }
> = {
  All: { icon: 'list', bg: COLORS.brandSoft, color: COLORS.brand },
  Bills: { icon: 'flash', ...CATEGORY_COLORS.Bills },
  Personal: { icon: 'heart', ...CATEGORY_COLORS.Personal },
  Work: { icon: 'briefcase', ...CATEGORY_COLORS.Work },
  Health: { icon: 'medkit', ...CATEGORY_COLORS.Health },
  Recharge: { icon: 'phone-portrait', ...CATEGORY_COLORS.Recharge },
  Shopping: { icon: 'cart', ...CATEGORY_COLORS.Shopping },
};

type ReminderDetailsSheetProps = {
  item: ReminderItem;
  onClose: () => void;
  onDelete: () => void;
  onToggleComplete: () => void;
};

export default function ReminderDetailsSheet({
  item,
  onClose,
  onDelete,
  onToggleComplete,
}: ReminderDetailsSheetProps) {
  const category = CATEGORY_STYLE[item.category] ?? CATEGORY_STYLE.Personal;
  const when = item.date || item.section;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={[styles.categoryPill, { backgroundColor: category.bg }]}>
              <Ionicons name={category.icon} size={14} color={category.color} />
              <Text style={[styles.categoryText, { color: category.color }]}>{item.category}</Text>
            </View>
            <TouchableOpacity style={styles.closeButton} onPress={onClose} activeOpacity={0.8}>
              <Ionicons name="close" size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.title, item.completed && styles.titleDone]}>{item.title}</Text>

          <View style={styles.infoCard}>
            <InfoRow icon="time-outline" label="Time" value={item.time} />
            <InfoRow icon="calendar-outline" label="When" value={when} />
            {item.recurring ? (
              <InfoRow icon="repeat-outline" label="Repeat" value={item.repeatInterval || 'Repeats'} />
            ) : null}
            {item.amount ? <InfoRow icon="wallet-outline" label="Amount" value={item.amount} /> : null}
            {item.note ? <InfoRow icon="document-text-outline" label="Note" value={item.note} /> : null}
          </View>

          {!(item.sharedId && item.completed) && (
            <TouchableOpacity
              style={[styles.primaryButton, item.completed && styles.reopenButton]}
              onPress={onToggleComplete}
              activeOpacity={0.88}
            >
              <Ionicons
                name={item.completed ? 'arrow-undo-outline' : 'checkmark-circle-outline'}
                size={18}
                color={item.completed ? COLORS.brand : COLORS.surface}
              />
              <Text style={[styles.primaryText, item.completed && styles.reopenText]}>
                {item.completed ? 'Re-open' : 'Mark done'}
              </Text>
            </TouchableOpacity>
          )}

          {!item.sharedId && (
            <TouchableOpacity style={styles.deleteButton} onPress={onDelete} activeOpacity={0.8}>
              <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
              <Text style={styles.deleteText}>Delete reminder</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={16} color={COLORS.brand} />
      </View>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 28 : 20,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 -12px 40px rgba(79, 70, 229, 0.16)' }
      : {
          shadowColor: COLORS.brand,
          shadowOffset: { width: 0, height: -8 },
          shadowOpacity: 0.16,
          shadowRadius: 20,
          elevation: 12,
        }),
  },
  handle: {
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.line,
    alignSelf: 'center',
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  categoryText: {
    fontSize: 12,
    fontFamily: FONTS.extrabold,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.lineSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontFamily: FONTS.extrabold,
    color: COLORS.inkStrong,
    letterSpacing: -0.4,
    lineHeight: 28,
    marginBottom: 16,
  },
  titleDone: {
    color: COLORS.muted,
  },
  infoCard: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  infoIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: COLORS.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  infoLabel: {
    width: 58,
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.muted,
  },
  infoValue: {
    flex: 1,
    fontSize: 14,
    fontFamily: FONTS.extrabold,
    color: COLORS.inkStrong,
    textAlign: 'right',
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.brand,
    borderRadius: 16,
    paddingVertical: 14,
  },
  reopenButton: {
    backgroundColor: COLORS.brandSoft,
  },
  primaryText: {
    color: COLORS.surface,
    fontSize: 15,
    fontFamily: FONTS.extrabold,
  },
  reopenText: {
    color: COLORS.brand,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
  },
  deleteText: {
    color: COLORS.danger,
    fontSize: 14,
    fontFamily: FONTS.extrabold,
  },
});
