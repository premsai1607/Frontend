import React, { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import AlarmCallScreen from './AlarmCallScreen';
import { useReminders } from '../context/ReminderContext';
import {
  ALARM_DONE_ACTION,
  ALARM_SNOOZE_ACTION,
  AlarmPayload,
  readAlarm,
  snoozeReminderNotification,
} from '../notifications/reminders';

const HANDLED_KEY = '@lifeos_alarm_response';
const handledResponses = new Set<string>();

type Ringing = {
  reminder: AlarmPayload;
  notificationId?: string;
  token: number;
};

const responseKey = (response: Notifications.NotificationResponse) =>
  `${response.notification.request.identifier}:${response.notification.date}:${response.actionIdentifier}`;

export default function AlarmOverlay() {
  const { reminders, completeReminder } = useReminders();
  const [ringing, setRinging] = useState<Ringing | null>(null);
  const completeRef = useRef(completeReminder);
  const ringingRef = useRef(ringing);
  const seenDue = useRef(new Set<string>());
  const silenced = useRef(new Set<string>());
  const snoozeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snoozeUntil = useRef(0);
  completeRef.current = completeReminder;
  ringingRef.current = ringing;

  const presentRinging = (reminder: AlarmPayload, notificationId?: string) => {
    if (Date.now() + 1500 < snoozeUntil.current) return;
    snoozeUntil.current = 0;
    silenced.current.delete(reminder.id);
    setRinging({ reminder, notificationId, token: Date.now() });
  };
  const presentRef = useRef(presentRinging);
  presentRef.current = presentRinging;

  const armSnooze = (reminder: AlarmPayload, minutes: number) => {
    if (snoozeTimer.current) clearTimeout(snoozeTimer.current);
    const delay = minutes * 60 * 1000;
    snoozeUntil.current = Date.now() + delay;
    snoozeTimer.current = setTimeout(() => {
      snoozeTimer.current = null;
      presentRef.current(reminder);
    }, delay);
    if (Platform.OS !== 'web') {
      snoozeReminderNotification(reminder, minutes).catch((error) =>
        console.warn('Could not schedule snooze', error)
      );
    }
  };
  const armSnoozeRef = useRef(armSnooze);
  armSnoozeRef.current = armSnooze;

  useEffect(() => {
    if (Platform.OS === 'web') return;

    let cancelled = false;

    const handle = async (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const reminder = readAlarm(response.notification.request.content.data);
      if (!reminder) return;
      const key = responseKey(response);
      if (handledResponses.has(key)) return;
      handledResponses.add(key);
      const seen = await AsyncStorage.getItem(HANDLED_KEY);
      if (seen === key || cancelled) return;
      await AsyncStorage.setItem(HANDLED_KEY, key);

      const notificationId = response.notification.request.identifier;
      if (response.actionIdentifier === ALARM_SNOOZE_ACTION) {
        armSnoozeRef.current(reminder, 5);
        Notifications.dismissNotificationAsync(notificationId).catch(() => undefined);
        setRinging(null);
        return;
      }
      if (response.actionIdentifier === ALARM_DONE_ACTION) {
        snoozeUntil.current = 0;
        if (snoozeTimer.current) clearTimeout(snoozeTimer.current);
        completeRef.current(reminder.id);
        Notifications.dismissNotificationAsync(notificationId).catch(() => undefined);
        setRinging(null);
        return;
      }
      presentRef.current(reminder, notificationId);
    };

    const received = Notifications.addNotificationReceivedListener((notification) => {
      const reminder = readAlarm(notification.request.content.data);
      if (!reminder || cancelled) return;
      presentRef.current(reminder, notification.request.identifier);
    });
    const responded = Notifications.addNotificationResponseReceivedListener((response) => {
      handle(response).catch((e) => console.warn('Could not open reminder alarm', e));
    });
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (cancelled || !response) return;
        const age = Date.now() - response.notification.date;
        if (age > 90_000) return;
        return handle(response);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      received.remove();
      responded.remove();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (snoozeTimer.current) clearTimeout(snoozeTimer.current);
    };
  }, []);

  useEffect(() => {
    const tick = () => {
      if (ringingRef.current) return;
      const now = Date.now();
      const due = reminders.find((reminder) => {
        if (reminder.completed || !reminder.dueAt) return false;
        const at = new Date(reminder.dueAt).getTime();
        if (Number.isNaN(at) || at > now || now - at > 45_000) return false;
        const key = `${reminder.id}:${reminder.dueAt}`;
        if (seenDue.current.has(key) || silenced.current.has(reminder.id)) return false;
        return true;
      });
      if (!due?.dueAt) return;
      seenDue.current.add(`${due.id}:${due.dueAt}`);
      presentRef.current({
        id: due.id,
        title: due.title,
        time: due.time,
        note: due.note,
        category: due.category,
      });
    };
    tick();
    const id = setInterval(tick, 4000);
    return () => clearInterval(id);
  }, [reminders]);

  if (!ringing) return null;

  const dismissPresented = () => {
    silenced.current.add(ringing.reminder.id);
    if (!ringing.notificationId || Platform.OS === 'web') return;
    Notifications.dismissNotificationAsync(ringing.notificationId).catch(() => undefined);
  };

  return (
    <AlarmCallScreen
      key={ringing.token}
      title={ringing.reminder.title}
      time={ringing.reminder.time}
      category={ringing.reminder.category}
      note={ringing.reminder.note}
      onSnooze={async (minutes) => {
        armSnooze(ringing.reminder, minutes);
        dismissPresented();
      }}
      onDone={() => {
        snoozeUntil.current = 0;
        if (snoozeTimer.current) clearTimeout(snoozeTimer.current);
        completeReminder(ringing.reminder.id);
        dismissPresented();
        setRinging(null);
      }}
      onDismiss={() => {
        dismissPresented();
        setRinging(null);
      }}
    />
  );
}
