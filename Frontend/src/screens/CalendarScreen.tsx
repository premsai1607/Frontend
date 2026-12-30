import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useReminders } from '../context/ReminderContext';
import { ReminderItem, UserProfile } from '../types/reminder';
import ProfileHeaderButton from '../components/ProfileHeaderButton';
import NotificationHeaderButton from '../components/NotificationHeaderButton';

import { COLORS, FONTS, GRADIENTS, DECOR } from '../theme';
interface CalendarScreenProps {
  onBack: () => void;
  user: UserProfile;
  onOpenProfile: () => void;
  onSelectTab?: (tab: 'home' | 'reminders' | 'shared') => void;
}

const DAYS_OF_WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

// Dates in Nov 2026 that have scheduled reminders (marked with dots)
const DATES_WITH_REMINDERS = [3, 8, 10, 12, 15, 18, 22, 25, 28];

export default function CalendarScreen({
  onBack,
  user,
  onOpenProfile,
  onSelectTab,
}: CalendarScreenProps) {
  const { reminders, toggleComplete } = useReminders();

  const [selectedDay, setSelectedDay] = useState<number>(8);
  const [currentMonth] = useState('November');
  const [currentYear] = useState(2026);

  // November 2026 has 30 days and starts on Sunday (day 0)
  const totalDays = 30;
  const startDayOfWeek = 0; // 0 = Sunday

  // Generate calendar grid cells (empty leading slots + day numbers)
  const calendarCells = [];
  for (let i = 0; i < startDayOfWeek; i++) {
    calendarCells.push(null);
  }
  for (let d = 1; d <= totalDays; d++) {
    calendarCells.push(d);
  }

  // Filter reminders for the selected day
  // Nov 8 is Today, Nov 9 is Tomorrow, Nov 10-14 is This week
  const dayReminders = reminders.filter((r) => {
    if (selectedDay === 8) {
      return r.section === 'Today' || r.time.includes('5:00 PM') || r.time.includes('6:30 PM') || r.time.includes('8:00 PM');
    }
    if (selectedDay === 9) {
      return r.section === 'Tomorrow';
    }
    return r.section === 'This week' || r.recurring;
  });

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeContainer}>
      {/* Background Pastel Gradient */}
      <LinearGradient
        colors={GRADIENTS.backdrop}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Ambient Blurred Pastel Glass Circles */}
      <View style={styles.ambientTopRight} pointerEvents="none" />
      <View style={styles.ambientMidLeft} pointerEvents="none" />

      {/* -------------------------------------------------------------
          1. HEADER (Back Button + "Calendar" Title)
      ------------------------------------------------------------- */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={onBack}
          activeOpacity={0.8}
        >
          <Ionicons name="chevron-back" size={22} color={COLORS.inkStrong} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Calendar</Text>

        <View style={styles.headerActions}>
          <NotificationHeaderButton />
          <ProfileHeaderButton user={user} onPress={onOpenProfile} />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* -----------------------------------------------------------
            2. MONTHLY CALENDAR CARD
        ----------------------------------------------------------- */}
        <View style={styles.calendarCard}>
          {/* Month Header Row */}
          <View style={styles.monthHeaderRow}>
            <Text style={styles.monthTitle}>
              {currentMonth} {currentYear}
            </Text>

            <View style={styles.monthArrowsRow}>
              <TouchableOpacity style={styles.monthArrowBtn} activeOpacity={0.7}>
                <Ionicons name="chevron-back" size={16} color={COLORS.muted} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.monthArrowBtn} activeOpacity={0.7}>
                <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Days of Week Row */}
          <View style={styles.daysOfWeekRow}>
            {DAYS_OF_WEEK.map((d, index) => (
              <Text key={`${d}-${index}`} style={styles.dayOfWeekText}>
                {d}
              </Text>
            ))}
          </View>

          {/* Days Grid */}
          <View style={styles.gridContainer}>
            {calendarCells.map((dayNum, index) => {
              if (dayNum === null) {
                return <View key={`empty-${index}`} style={styles.dayCell} />;
              }

              const isSelected = selectedDay === dayNum;
              const hasDot = DATES_WITH_REMINDERS.includes(dayNum);

              return (
                <TouchableOpacity
                  key={`day-${dayNum}`}
                  style={[
                    styles.dayCell,
                    isSelected && styles.dayCellSelected,
                  ]}
                  onPress={() => setSelectedDay(dayNum)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.dayNumberText,
                      isSelected && styles.dayNumberTextSelected,
                    ]}
                  >
                    {dayNum}
                  </Text>
                  {hasDot && (
                    <View
                      style={[
                        styles.dotIndicator,
                        isSelected && styles.dotIndicatorSelected,
                      ]}
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* -----------------------------------------------------------
            3. SECTION HEADER FOR SELECTED DATE
        ----------------------------------------------------------- */}
        <View style={styles.selectedDateHeaderRow}>
          <Text style={styles.selectedDateTitle}>
            {selectedDay === 8
              ? 'Sunday, 8 Nov'
              : selectedDay === 9
              ? 'Monday, 9 Nov'
              : `${selectedDay} Nov ${currentYear}`}
          </Text>
          <Text style={styles.remindersCountText}>
            {dayReminders.length} reminders
          </Text>
        </View>

        {/* -----------------------------------------------------------
            4. LIST OF REMINDERS FOR SELECTED DATE
        ----------------------------------------------------------- */}
        <View style={styles.remindersListContainer}>
          {dayReminders.map((item) => (
            <View key={item.id} style={styles.reminderCard}>
              <View style={styles.cardMainRow}>
                {/* Checkbox */}
                <TouchableOpacity
                  onPress={() => toggleComplete(item.id)}
                  style={[
                    styles.checkboxCircle,
                    item.completed && styles.checkboxCircleCompleted,
                  ]}
                  activeOpacity={0.7}
                >
                  {item.completed && (
                    <Ionicons name="checkmark" size={14} color={COLORS.surface} />
                  )}
                </TouchableOpacity>

                {/* Content */}
                <View style={styles.cardContent}>
                  <Text
                    style={[
                      styles.cardTitle,
                      item.completed && styles.cardTitleCompleted,
                    ]}
                  >
                    {item.title}
                  </Text>

                  <View style={styles.metaRow}>
                    <View style={styles.timeWrapper}>
                      <Ionicons
                        name="time-outline"
                        size={13}
                        color={COLORS.muted}
                        style={{ marginRight: 4 }}
                      />
                      <Text style={styles.timeText}>{item.time}</Text>
                    </View>

                    {/* Category Chip */}
                    <View
                      style={[
                        styles.categoryChip,
                        { backgroundColor: item.categoryBg || COLORS.warningSoft },
                      ]}
                    >
                      <Ionicons
                        name={(item.categoryIcon || 'flash') as any}
                        size={11}
                        color={item.categoryColor || COLORS.warning}
                        style={{ marginRight: 3 }}
                      />
                      <Text
                        style={[
                          styles.categoryText,
                          { color: item.categoryColor || COLORS.warning },
                        ]}
                      >
                        {item.category}
                      </Text>
                    </View>

                    {/* Repeat icon */}
                    {item.recurring && (
                      <Ionicons
                        name="repeat-outline"
                        size={14}
                        color={COLORS.muted}
                        style={{ marginLeft: 6 }}
                      />
                    )}
                  </View>
                </View>

              </View>
            </View>
          ))}
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  ambientTopRight: {
    ...DECOR.blobViolet,
  },
  ambientMidLeft: {
    ...DECOR.blobCyan,
  },

  // Header
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 4px 14px rgba(15, 23, 42, 0.06)' }
      : {
          shadowColor: COLORS.inkStrong,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 6,
          elevation: 2,
        }),
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: FONTS.bold,
    color: COLORS.inkStrong,
    letterSpacing: -0.3,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerSpacer: {
    width: 44,
    height: 44,
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 110,
  },

  // Calendar Card
  calendarCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 10px 30px rgba(99, 102, 241, 0.08)' }
      : {
          shadowColor: COLORS.brandLight,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.08,
          shadowRadius: 12,
          elevation: 3,
        }),
  },
  monthHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  monthTitle: {
    fontSize: 18,
    fontFamily: FONTS.bold,
    color: COLORS.inkStrong,
  },
  monthArrowsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  monthArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.lineSoft,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 2px 6px rgba(15, 23, 42, 0.05)' }
      : {
          shadowColor: COLORS.inkStrong,
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.05,
          shadowRadius: 3,
          elevation: 1,
        }),
  },

  // Days of Week
  daysOfWeekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  dayOfWeekText: {
    width: 38,
    textAlign: 'center',
    fontSize: 13,
    fontFamily: FONTS.semibold,
    color: COLORS.textSecondary,
  },

  // Grid
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  dayCell: {
    width: 38,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
    borderRadius: 14,
  },
  dayCellSelected: {
    backgroundColor: COLORS.brand,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 6px 16px rgba(79, 70, 229, 0.35)' }
      : {
          shadowColor: COLORS.brand,
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.35,
          shadowRadius: 8,
          elevation: 4,
        }),
  },
  dayNumberText: {
    fontSize: 15,
    fontFamily: FONTS.semibold,
    color: '#1E293B',
  },
  dayNumberTextSelected: {
    color: COLORS.surface,
    fontFamily: FONTS.bold,
  },
  dotIndicator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.brandLight,
    marginTop: 3,
  },
  dotIndicatorSelected: {
    backgroundColor: COLORS.surface,
  },

  // Selected Date Header
  selectedDateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 24,
    marginBottom: 14,
  },
  selectedDateTitle: {
    fontSize: 18,
    fontFamily: FONTS.bold,
    color: COLORS.inkStrong,
  },
  remindersCountText: {
    fontSize: 14,
    fontFamily: FONTS.medium,
    color: COLORS.muted,
  },

  // Reminders List
  remindersListContainer: {
    gap: 12,
  },
  reminderCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 4px 14px rgba(99, 102, 241, 0.05)' }
      : {
          shadowColor: COLORS.brandLight,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 6,
          elevation: 2,
        }),
  },
  cardMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
    backgroundColor: COLORS.surface,
  },
  checkboxCircleCompleted: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.brand,
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: FONTS.bold,
    color: COLORS.inkStrong,
    marginBottom: 6,
  },
  cardTitleCompleted: {
    textDecorationLine: 'line-through',
    color: COLORS.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  timeWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  timeText: {
    fontSize: 12,
    fontFamily: FONTS.medium,
    color: COLORS.muted,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  categoryText: {
    fontSize: 11,
    fontFamily: FONTS.bold,
  },
  bottomSpacer: {
    height: 20,
  },
});

