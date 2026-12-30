import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ReminderItem, ReminderCategory, ReminderSection, UserProfile } from '../types/reminder';
import ProfileHeaderButton from '../components/ProfileHeaderButton';
import NotificationHeaderButton from '../components/NotificationHeaderButton';
import ReminderDetailsSheet from '../components/ReminderDetailsSheet';
import { useReminders } from '../context/ReminderContext';
import { useSharedInbox } from '../context/SharedInboxContext';
import { sharedReminderToItem } from '../utils/sharedReminderItem';
import AddReminderScreen from './AddReminderScreen';
import CalendarScreen from './CalendarScreen';

import { COLORS, FONTS, GRADIENTS, DECOR } from '../theme';
const CATEGORIES: ReminderCategory[] = [
  'All',
  'Bills',
  'Personal',
  'Work',
  'Health',
];

interface RemindersScreenProps {
  user: UserProfile;
  onOpenProfile: () => void;
  onOpenCalendar?: () => void;
}

export default function RemindersScreen({
  user,
  onOpenProfile,
  onOpenCalendar,
}: RemindersScreenProps) {
  const { reminders, toggleComplete, deleteReminder } = useReminders();
  const { received, markDone } = useSharedInbox();
  const allReminders = [
    ...reminders,
    ...received.filter((item) => item.status !== 'Declined').map(sharedReminderToItem),
  ].sort(
    (left, right) => new Date(left.dueAt ?? 0).getTime() - new Date(right.dueAt ?? 0).getTime()
  );
  const activeCount = allReminders.filter((item) => !item.completed).length;
  const todayCount = allReminders.filter((item) => item.section === 'Today' && !item.completed).length;

  const finishReminder = (item: ReminderItem) => {
    if (item.sharedId) {
      if (!item.completed) markDone(item.sharedId).catch(() => undefined);
      return;
    }
    toggleComplete(item.id);
  };

  const removeReminder = (item: ReminderItem) => {
    if (item.sharedId) return;
    deleteReminder(item.id);
  };

  const [selectedCategory, setSelectedCategory] = useState<ReminderCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingItem, setEditingItem] = useState<ReminderItem | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  // Filter reminders by Category and Search query
  const filteredList = allReminders.filter((r) => {
    const matchesCategory =
      selectedCategory === 'All' || r.category === selectedCategory;
    const query = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !query ||
      r.title.toLowerCase().includes(query) ||
      r.time.toLowerCase().includes(query) ||
      (r.sharedFrom ?? '').toLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  });

  // Group by sections: 'Today', 'Tomorrow', 'This week'
  const sections: ReminderSection[] = ['Today', 'Tomorrow', 'This week', 'Later'];

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeContainer}>
      {/* Background Soft Pastel Gradient */}
      <LinearGradient
        colors={GRADIENTS.backdrop}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Ambient Blurred Pastel Blobs for Glassmorphism */}
      <View style={styles.ambientBlobTopRight} pointerEvents="none" />
      <View style={styles.ambientBlobMidLeft} pointerEvents="none" />
      <View style={styles.ambientBlobBottomRight} pointerEvents="none" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* -------------------------------------------------------------
            1. HEADER (Title, Active Counts, and Calendar Icon Button)
        ------------------------------------------------------------- */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.screenTitle}>Reminders</Text>
            <Text style={styles.screenSubtitle}>
              {activeCount} active • {todayCount} due today
            </Text>
          </View>

          <View style={styles.headerButtonsRow}>
            {/* Calendar Icon Button */}
            <TouchableOpacity
              style={styles.calendarHeaderBtn}
              onPress={() => {
                if (onOpenCalendar) {
                  onOpenCalendar();
                } else {
                  setIsCalendarOpen(true);
                }
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="calendar-outline" size={20} color={COLORS.ink} />
            </TouchableOpacity>

            <NotificationHeaderButton />
            <ProfileHeaderButton user={user} onPress={onOpenProfile} />
          </View>
        </View>

        {/* -------------------------------------------------------------
            2. SEARCH BAR (With Search Icon and Mic Accent)
        ------------------------------------------------------------- */}
        <View style={styles.searchBarWrapper}>
          <Ionicons
            name="search-outline"
            size={18}
            color={COLORS.faint}
            style={{ marginRight: 8 }}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search reminders"
            placeholderTextColor={COLORS.faint}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color={COLORS.faint} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={() => setIsAddOpen(true)}>
              <Ionicons name="mic-outline" size={20} color={COLORS.brandLight} />
            </TouchableOpacity>
          )}
        </View>

        {/* -------------------------------------------------------------
            3. CATEGORY FILTER PILLS (All, Bills, Personal, Work, Health)
        ------------------------------------------------------------- */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryPillsScroll}
        >
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryPillBtn,
                  isSelected && styles.categoryPillBtnActive,
                ]}
                onPress={() => setSelectedCategory(cat)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.categoryPillBtnText,
                    isSelected && styles.categoryPillBtnTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* -------------------------------------------------------------
            4. GROUPED REMINDERS LIST BY TIMEFRAME (Today, Tomorrow, This week)
        ------------------------------------------------------------- */}
        {sections.map((sec) => {
          const sectionItems = filteredList.filter((item) => item.section === sec);
          if (sectionItems.length === 0) return null;

          return (
            <View key={sec} style={styles.sectionContainer}>
              {/* Section Header Label */}
              <Text style={styles.sectionHeaderLabel}>{sec}</Text>

              {sectionItems.map((item) => {
                const isDone = item.completed;

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.reminderCard,
                      isDone && styles.reminderCardDone,
                    ]}
                    onPress={() => setEditingItem(item)}
                    activeOpacity={0.85}
                  >
                    {/* Left Circular Checkbox */}
                    <TouchableOpacity
                      style={[
                        styles.checkboxCircle,
                        isDone && styles.checkboxCircleChecked,
                      ]}
                      onPress={() => finishReminder(item)}
                    >
                      {isDone && (
                        <Ionicons name="checkmark" size={14} color={COLORS.surface} />
                      )}
                    </TouchableOpacity>

                    {/* Middle: Content */}
                    <View style={styles.cardCenter}>
                      <Text
                        style={[
                          styles.cardTitle,
                          isDone && styles.cardTitleDone,
                        ]}
                      >
                        {item.title}
                      </Text>
                      {!!item.sharedFrom && (
                        <Text style={styles.sharedFromText}>From {item.sharedFrom}</Text>
                      )}

                      <View style={styles.cardSubRow}>
                        {/* Time with Clock Icon */}
                        <View style={styles.timeRow}>
                          <Ionicons
                            name="time-outline"
                            size={13}
                            color={COLORS.muted}
                            style={{ marginRight: 3 }}
                          />
                          <Text style={styles.timeText}>{item.time}</Text>
                        </View>

                        {/* Category Tag Pill */}
                        <View
                          style={[
                            styles.categoryBadge,
                            { backgroundColor: item.categoryBg || COLORS.warningSoft },
                          ]}
                        >
                          <Ionicons
                            name={(item.categoryIcon as any) || 'flash'}
                            size={11}
                            color={item.categoryColor || COLORS.warning}
                            style={{ marginRight: 3 }}
                          />
                          <Text
                            style={[
                              styles.categoryBadgeText,
                              { color: item.categoryColor || COLORS.warning },
                            ]}
                          >
                            {item.category}
                          </Text>
                        </View>

                        {/* Repeat Icon if Recurring */}
                        {item.recurring && (
                          <Ionicons
                            name="repeat"
                            size={14}
                            color={COLORS.muted}
                            style={{ marginLeft: 3 }}
                          />
                        )}
                      </View>
                    </View>

                  </TouchableOpacity>
                );
              })}
            </View>
          );
        })}

        {filteredList.length === 0 && (
          <View style={styles.emptyContainer}>
            <Ionicons name="search-outline" size={42} color={COLORS.lineStrong} />
            <Text style={styles.emptyTitle}>No matching reminders</Text>
            <Text style={styles.emptySubtitle}>
              Try picking another category or clear your search query.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* -------------------------------------------------------------
          EDIT / DETAILS MODAL
      ------------------------------------------------------------- */}
      {editingItem && (
        <ReminderDetailsSheet
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onDelete={() => {
            removeReminder(editingItem);
            setEditingItem(null);
          }}
          onToggleComplete={() => {
            finishReminder(editingItem);
            setEditingItem(null);
          }}
        />
      )}

      {/* Add Reminder Modal */}
      <Modal
        visible={isAddOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setIsAddOpen(false)}
      >
        <AddReminderScreen
          onClose={() => setIsAddOpen(false)}
          user={user}
          onOpenProfile={onOpenProfile}
        />
      </Modal>

      {/* Calendar Screen Modal */}
      <Modal
        visible={isCalendarOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setIsCalendarOpen(false)}
      >
        <CalendarScreen
          onBack={() => setIsCalendarOpen(false)}
          user={user}
          onOpenProfile={onOpenProfile}
        />
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  headerButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  safeContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 160,
  },
  ambientBlobTopRight: {
    ...DECOR.blobViolet,
  },
  ambientBlobMidLeft: {
    ...DECOR.blobCyan,
  },
  ambientBlobBottomRight: {
    ...DECOR.blobPurple,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 4,
  },
  screenTitle: {
    fontSize: 32,
    fontFamily: FONTS.extrabold,
    color: COLORS.inkStrong,
    letterSpacing: -0.6,
  },
  screenSubtitle: {
    fontSize: 13,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    marginTop: 2,
  },
  calendarHeaderBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 16,
    height: 48,
    marginBottom: 16,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: FONTS.semibold,
    color: COLORS.inkStrong,
    paddingVertical: 8,
  },
  categoryPillsScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
    paddingHorizontal: 2,
  },
  categoryPillBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  categoryPillBtnActive: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.brand,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  categoryPillBtnText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.muted,
  },
  categoryPillBtnTextActive: {
    color: COLORS.surface,
    fontFamily: FONTS.extrabold,
  },
  sectionContainer: {
    marginBottom: 18,
  },
  sectionHeaderLabel: {
    fontSize: 14,
    fontFamily: FONTS.extrabold,
    color: COLORS.inkStrong,
    marginBottom: 10,
    marginLeft: 2,
  },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    padding: 16,
    marginBottom: 10,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  reminderCardDone: {
    backgroundColor: 'rgba(248, 250, 252, 0.7)',
    opacity: 0.65,
  },
  checkboxCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  checkboxCircleChecked: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.brand,
  },
  cardCenter: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: FONTS.extrabold,
    color: COLORS.inkStrong,
    lineHeight: 20,
    marginBottom: 6,
  },
  cardTitleDone: {
    textDecorationLine: 'line-through',
    color: COLORS.muted,
  },
  sharedFromText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.brand,
    marginTop: -2,
    marginBottom: 4,
  },
  cardSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timeText: {
    fontSize: 12,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontFamily: FONTS.extrabold,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: FONTS.extrabold,
    color: COLORS.inkStrong,
    marginTop: 10,
  },
  emptySubtitle: {
    fontSize: 13,
    fontFamily: FONTS.semibold,
    color: COLORS.muted,
    marginTop: 4,
    textAlign: 'center',
  },
});
