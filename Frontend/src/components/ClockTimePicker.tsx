import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { COLORS, FONTS } from '../theme';
const SIZE = 268;
const CENTER = SIZE / 2;
const NUMBER_RADIUS = 104;

type Period = 'AM' | 'PM';
type ClockMode = 'hour' | 'minute';

const pad = (value: number) => value.toString().padStart(2, '0');

const readClock = (date: Date) => {
  const period: Period = date.getHours() >= 12 ? 'PM' : 'AM';
  const hour12 = date.getHours() % 12 || 12;
  return { hour: hour12, minute: date.getMinutes(), period };
};

const withClock = (base: Date, hour: number, minute: number, period: Period) => {
  const next = new Date(base);
  let hours = hour % 12;
  if (period === 'PM') hours += 12;
  next.setHours(hours, minute, 0, 0);
  return next;
};

interface ClockTimePickerProps {
  value: Date;
  onConfirm: (date: Date) => void;
}

export default function ClockTimePicker({ value, onConfirm }: ClockTimePickerProps) {
  const initial = readClock(value);
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);
  const [period, setPeriod] = useState<Period>(initial.period);
  const [mode, setMode] = useState<ClockMode>('hour');

  const applyTouch = (x: number, y: number, commit: boolean) => {
    const dx = x - CENTER;
    const dy = y - CENTER;
    let degrees = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (degrees < 0) degrees += 360;

    if (mode === 'hour') {
      const nextHour = Math.round(degrees / 30) % 12 || 12;
      setHour(nextHour);
      if (commit) setMode('minute');
      return;
    }

    setMinute(Math.round(degrees / 6) % 60);
  };

  const numbers = mode === 'hour'
    ? Array.from({ length: 12 }, (_, index) => index + 1)
    : Array.from({ length: 12 }, (_, index) => index * 5);
  const handAngle = mode === 'hour' ? (hour % 12) * 30 : minute * 6;
  const handLength = mode === 'hour' ? 74 : 98;

  return (
    <View>
      <View style={styles.readout}>
        <TouchableOpacity onPress={() => setMode('hour')} activeOpacity={0.7}>
          <Text style={[styles.digit, mode === 'hour' && styles.digitActive]}>{pad(hour)}</Text>
        </TouchableOpacity>
        <Text style={styles.colon}>:</Text>
        <TouchableOpacity onPress={() => setMode('minute')} activeOpacity={0.7}>
          <Text style={[styles.digit, mode === 'minute' && styles.digitActive]}>
            {pad(minute)}
          </Text>
        </TouchableOpacity>
        <View style={styles.periodColumn}>
          {(['AM', 'PM'] as Period[]).map((item) => (
            <TouchableOpacity
              key={item}
              style={[styles.periodButton, period === item && styles.periodButtonOn]}
              onPress={() => setPeriod(item)}
              activeOpacity={0.8}
            >
              <Text style={[styles.periodText, period === item && styles.periodTextOn]}>
                {item}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <Text style={styles.hint}>
        {mode === 'hour' ? 'Turn the clock to the hour' : 'Turn the clock to the minutes'}
      </Text>

      <View
        style={styles.face}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(event) =>
          applyTouch(event.nativeEvent.locationX, event.nativeEvent.locationY, false)
        }
        onResponderMove={(event) =>
          applyTouch(event.nativeEvent.locationX, event.nativeEvent.locationY, false)
        }
        onResponderRelease={(event) =>
          applyTouch(event.nativeEvent.locationX, event.nativeEvent.locationY, true)
        }
      >
        {numbers.map((number) => {
          const degrees = (mode === 'hour' ? number % 12 : number / 5) * 30;
          const radians = ((degrees - 90) * Math.PI) / 180;
          const selected = mode === 'hour' ? number === hour : number === minute;
          return (
            <View
              key={`${mode}-${number}`}
              pointerEvents="none"
              style={[
                styles.number,
                {
                  left: CENTER + NUMBER_RADIUS * Math.cos(radians) - 18,
                  top: CENTER + NUMBER_RADIUS * Math.sin(radians) - 18,
                },
                selected && styles.numberSelected,
              ]}
            >
              <Text style={[styles.numberText, selected && styles.numberTextSelected]}>
                {mode === 'minute' ? pad(number) : number}
              </Text>
            </View>
          );
        })}

        <View
          pointerEvents="none"
          style={[styles.handLayer, { transform: [{ rotate: `${handAngle}deg` }] }]}
        >
          <View style={[styles.hand, { height: handLength, top: CENTER - handLength }]} />
        </View>
        <View pointerEvents="none" style={styles.knob} />
      </View>

      <TouchableOpacity
        style={styles.confirmButton}
        activeOpacity={0.85}
        onPress={() => onConfirm(withClock(value, hour, minute, period))}
      >
        <Text style={styles.confirmText}>Set time</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  readout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  digit: {
    fontSize: 40,
    fontFamily: FONTS.bold,
    color: COLORS.faint,
    minWidth: 58,
    textAlign: 'center',
  },
  digitActive: {
    color: COLORS.brand,
  },
  colon: {
    fontSize: 36,
    fontFamily: FONTS.bold,
    color: COLORS.lineStrong,
    marginBottom: 4,
  },
  periodColumn: {
    marginLeft: 12,
    gap: 6,
  },
  periodButton: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: COLORS.lineSoft,
  },
  periodButtonOn: {
    backgroundColor: COLORS.brand,
  },
  periodText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.muted,
  },
  periodTextOn: {
    color: COLORS.surface,
  },
  hint: {
    textAlign: 'center',
    color: COLORS.muted,
    fontSize: 13,
    fontFamily: FONTS.regular,
    marginBottom: 12,
  },
  face: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    alignSelf: 'center',
  },
  number: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberSelected: {
    backgroundColor: COLORS.brand,
  },
  numberText: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.text,
  },
  numberTextSelected: {
    color: COLORS.surface,
  },
  handLayer: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: SIZE,
    height: SIZE,
  },
  hand: {
    position: 'absolute',
    left: CENTER - 1.5,
    width: 3,
    borderRadius: 2,
    backgroundColor: COLORS.brand,
  },
  knob: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.brand,
    left: CENTER - 6,
    top: CENTER - 6,
  },
  confirmButton: {
    marginTop: 16,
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
