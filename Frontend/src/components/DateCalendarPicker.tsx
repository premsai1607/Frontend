import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { COLORS, FONTS } from '../theme';
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

interface DateCalendarPickerProps {
  value: Date;
  onConfirm: (date: Date) => void;
}

export default function DateCalendarPicker({ value, onConfirm }: DateCalendarPickerProps) {
  const today = useMemo(() => new Date(), []);
  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(value.getFullYear(), value.getMonth(), 1)
  );
  const [selected, setSelected] = useState(value);

  const cells = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const leading = new Date(year, month, 1).getDay();
    const count = new Date(year, month + 1, 0).getDate();
    const days: Array<Date | null> = [];
    for (let i = 0; i < leading; i += 1) days.push(null);
    for (let day = 1; day <= count; day += 1) days.push(new Date(year, month, day));
    return days;
  }, [visibleMonth]);

  const shiftMonth = (delta: number) => {
    setVisibleMonth(
      (current) => new Date(current.getFullYear(), current.getMonth() + delta, 1)
    );
  };

  return (
    <View>
      <View style={styles.monthRow}>
        <TouchableOpacity
          style={styles.monthButton}
          onPress={() => shiftMonth(-1)}
          activeOpacity={0.7}
        >
          <Ionicons name="chevron-back" size={18} color={COLORS.inkStrong} />
        </TouchableOpacity>
        <Text style={styles.monthTitle}>
          {visibleMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </Text>
        <TouchableOpacity
          style={styles.monthButton}
          onPress={() => shiftMonth(1)}
          activeOpacity={0.7}
        >
          <Ionicons name="chevron-forward" size={18} color={COLORS.inkStrong} />
        </TouchableOpacity>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAYS.map((day) => (
          <Text key={day} style={styles.weekday}>
            {day}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((day, index) => {
          const isSelected = !!day && sameDay(day, selected);
          const isToday = !!day && sameDay(day, today);
          return (
            <TouchableOpacity
              key={day ? day.toISOString() : `empty-${index}`}
              style={styles.cell}
              disabled={!day}
              activeOpacity={0.7}
              onPress={() => day && setSelected(day)}
            >
              {day ? (
                <View
                  style={[
                    styles.dayBubble,
                    isToday && !isSelected && styles.todayBubble,
                    isSelected && styles.selectedBubble,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      isToday && !isSelected && styles.todayText,
                      isSelected && styles.selectedText,
                    ]}
                  >
                    {day.getDate()}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.todayButton}
          onPress={() => {
            const now = new Date();
            setSelected(now);
            setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1));
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.todayButtonText}>Today</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.confirmButton}
          activeOpacity={0.85}
          onPress={() => {
            const next = new Date(value);
            next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
            onConfirm(next);
          }}
        >
          <Text style={styles.confirmText}>Set date</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  monthButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.lineSoft,
  },
  monthTitle: {
    fontSize: 16,
    fontFamily: FONTS.bold,
    color: COLORS.inkStrong,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekday: {
    width: '14.2857%',
    textAlign: 'center',
    fontSize: 12,
    fontFamily: FONTS.semibold,
    color: COLORS.textSecondary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: '14.2857%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayBubble: {
    borderWidth: 1.5,
    borderColor: COLORS.brand,
  },
  selectedBubble: {
    backgroundColor: COLORS.brand,
  },
  dayText: {
    fontSize: 14,
    fontFamily: FONTS.semibold,
    color: COLORS.inkStrong,
  },
  todayText: {
    color: COLORS.brand,
  },
  selectedText: {
    color: COLORS.surface,
    fontFamily: FONTS.bold,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  todayButton: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: COLORS.brandSoft,
  },
  todayButtonText: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.brand,
  },
  confirmButton: {
    flex: 1,
    backgroundColor: COLORS.brand,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  confirmText: {
    fontSize: 15,
    fontFamily: FONTS.bold,
    color: COLORS.surface,
  },
});
