import { Alert, AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { ReminderItem } from '../types/reminder';

import { COLORS } from '../theme';
export const ALARM_CATEGORY = 'reminderAlarm';
export const ALARM_SNOOZE_ACTION = 'snooze';
export const ALARM_DONE_ACTION = 'done';

export type AlarmPayload = {
  id: string;
  title: string;
  time: string;
  note?: string;
  category?: string;
};

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const data = notification.request.content.data as { kind?: string } | undefined;
      const alarm = readAlarm(data) != null;
      const sharedWhileOpen = data?.kind === 'shared' && AppState.currentState === 'active';
      return {
        shouldShowBanner: !alarm && !sharedWhileOpen,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        priority: Notifications.AndroidNotificationPriority.MAX,
      };
    },
  });
}

const notificationId = (id: string) => `reminder-${id}`;
const snoozeId = (id: string) => `snooze-${id}`;

let alarmCategoryReady: Promise<void> | null = null;

const ensureAlarmCategory = () => {
  if (Platform.OS === 'web') return Promise.resolve();
  if (!alarmCategoryReady) {
    alarmCategoryReady = Notifications.setNotificationCategoryAsync(ALARM_CATEGORY, [
      {
        identifier: ALARM_SNOOZE_ACTION,
        buttonTitle: 'Snooze',
        options: { opensAppToForeground: true },
      },
      {
        identifier: ALARM_DONE_ACTION,
        buttonTitle: 'Done',
        options: { opensAppToForeground: true },
      },
    ])
      .then(() => undefined)
      .catch((error) => {
        alarmCategoryReady = null;
        console.warn('Could not add reminder actions', error);
      });
  }
  return alarmCategoryReady;
};

export function readAlarm(data: unknown): AlarmPayload | null {
  if (!data || typeof data !== 'object') return null;
  const record = data as Record<string, unknown>;
  if (record.kind !== 'alarm') return null;
  const id = typeof record.reminderId === 'string' ? record.reminderId : '';
  if (!id) return null;
  return {
    id,
    title: typeof record.title === 'string' && record.title ? record.title : 'Reminder',
    time: typeof record.time === 'string' ? record.time : '',
    note: typeof record.note === 'string' && record.note ? record.note : undefined,
    category: typeof record.category === 'string' ? record.category : undefined,
  };
}

const alarmContent = (reminder: AlarmPayload): Notifications.NotificationContentInput => ({
  title: reminder.title,
  subtitle: 'Reminder',
  body: reminder.note?.trim() || reminder.time || 'It’s time',
  sound: Platform.OS === 'ios' ? 'defaultRingtone' : 'default',
  priority: Notifications.AndroidNotificationPriority.MAX,
  vibrate: [0, 500, 250, 500, 250, 800],
  color: COLORS.brand,
  categoryIdentifier: ALARM_CATEGORY,
  data: {
    kind: 'alarm',
    reminderId: reminder.id,
    title: reminder.title,
    time: reminder.time,
    note: reminder.note ?? '',
    category: reminder.category ?? '',
  },
});

const allowNotifications = async (ask: boolean) => {
  if (Platform.OS === 'web') return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted') return true;
  if (!ask) return false;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === 'granted';
};

const dueTrigger = (reminder: ReminderItem, due: Date): Notifications.NotificationTriggerInput | null => {
  const hour = due.getHours();
  const minute = due.getMinutes();
  const repeat = reminder.repeatInterval;

  if (repeat === 'Daily') {
    return {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    };
  }
  if (repeat === 'Every week') {
    return {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: due.getDay() + 1,
      hour,
      minute,
    };
  }
  if (repeat === 'Every month') {
    return {
      type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
      day: due.getDate(),
      hour,
      minute,
    };
  }
  if (repeat === 'Every year') {
    return {
      type: Notifications.SchedulableTriggerInputTypes.YEARLY,
      day: due.getDate(),
      month: due.getMonth(),
      hour,
      minute,
    };
  }
  if (due.getTime() <= Date.now() + 1000) return null;
  return {
    type: Notifications.SchedulableTriggerInputTypes.DATE,
    date: due,
  };
};

export async function scheduleReminderNotification(reminder: ReminderItem) {
  if (Platform.OS === 'web' || reminder.completed || !reminder.dueAt) return;
  const due = new Date(reminder.dueAt);
  const trigger = dueTrigger(reminder, due);
  await Notifications.cancelScheduledNotificationAsync(notificationId(reminder.id)).catch(
    () => undefined
  );
  if (!trigger) return;
  await ensureAlarmCategory();

  await Notifications.scheduleNotificationAsync({
    identifier: notificationId(reminder.id),
    content: alarmContent({
      id: reminder.id,
      title: reminder.title,
      time: reminder.time,
      note: reminder.note,
      category: reminder.category,
    }),
    trigger,
  });
}

export async function snoozeReminderNotification(reminder: AlarmPayload, minutes: number) {
  if (Platform.OS === 'web') return;
  await ensureAlarmCategory();
  const when = new Date(Date.now() + minutes * 60 * 1000);
  await Notifications.cancelScheduledNotificationAsync(snoozeId(reminder.id)).catch(() => undefined);
  await Notifications.scheduleNotificationAsync({
    identifier: snoozeId(reminder.id),
    content: alarmContent({
      ...reminder,
      time: when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
    }),
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: minutes * 60,
      repeats: false,
    },
  });
}

export async function cancelReminderNotification(id: string) {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(notificationId(id)).catch(() => undefined);
  await Notifications.cancelScheduledNotificationAsync(snoozeId(id)).catch(() => undefined);
}

export async function notifyReminderSaved(reminder: ReminderItem) {
  if (Platform.OS === 'web') {
    const due = reminder.dueAt ? new Date(reminder.dueAt) : null;
    const when = due
      ? due.toLocaleString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })
      : reminder.time;
    Alert.alert('Reminder saved', `${reminder.title} is set for ${when}.`);
    return false;
  }

  const allowed = await allowNotifications(true);
  if (!allowed) return false;

  const due = reminder.dueAt ? new Date(reminder.dueAt) : null;
  const when = due
    ? due.toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : reminder.time;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Reminder set',
      body: `${reminder.title} · ${when}`,
      sound: 'default',
    },
    trigger: null,
  });
  await scheduleReminderNotification(reminder);
  return true;
}

export async function rescheduleSavedReminders(reminders: ReminderItem[]) {
  const allowed = await allowNotifications(false);
  if (!allowed) return;
  await Promise.all(
    reminders.map((reminder) =>
      reminder.completed
        ? cancelReminderNotification(reminder.id)
        : scheduleReminderNotification(reminder)
    )
  );
}

/** Removes every alarm and notification this account scheduled on the device (sign-out, account deletion). */
export async function clearAllReminderNotifications() {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
  await Notifications.dismissAllNotificationsAsync().catch(() => undefined);
}
