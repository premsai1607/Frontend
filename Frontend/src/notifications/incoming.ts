import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { ApiSharedReminder } from '../api/sharedReminders';

export const SHARED_CATEGORY = 'sharedReminder';
const ACCEPT_ACTION = 'accept';
const DECLINE_ACTION = 'decline';

const notificationId = (id: string) => `shared-in-${id}`;

let categoryReady: Promise<void> | null = null;

const ensureCategory = () => {
  if (Platform.OS === 'web') return Promise.resolve();
  if (!categoryReady) {
    categoryReady = Notifications.setNotificationCategoryAsync(SHARED_CATEGORY, [
      {
        identifier: DECLINE_ACTION,
        buttonTitle: 'Decline',
        options: { opensAppToForeground: true },
      },
      {
        identifier: ACCEPT_ACTION,
        buttonTitle: 'Accept',
        options: { opensAppToForeground: true },
      },
    ])
      .then(() => undefined)
      .catch((error) => {
        categoryReady = null;
        console.warn('Could not add shared reminder actions', error);
      });
  }
  return categoryReady;
};

const allowNotifications = async () => {
  if (Platform.OS === 'web') return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted') return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === 'granted';
};

export async function presentSharedReminderNotification(item: ApiSharedReminder) {
  if (Platform.OS === 'web' || AppState.currentState === 'active') return;
  if (!(await allowNotifications())) return;
  await ensureCategory();
  const identifier = notificationId(item.id);
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: {
      title: `${item.person.name} sent a reminder`,
      body: item.title,
      sound: 'default',
      categoryIdentifier: SHARED_CATEGORY,
      data: { kind: 'shared', sharedId: item.id },
    },
    trigger: null,
  });
}

export async function dismissSharedReminderNotification(id: string) {
  if (Platform.OS === 'web') return;
  const identifier = notificationId(id);
  await Notifications.dismissNotificationAsync(identifier).catch(() => undefined);
  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => undefined);
}

export function readSharedAction(response: Notifications.NotificationResponse) {
  const data = response.notification.request.content.data as { kind?: string; sharedId?: string };
  if (data?.kind !== 'shared' || !data.sharedId) return null;
  if (response.actionIdentifier !== ACCEPT_ACTION && response.actionIdentifier !== DECLINE_ACTION) {
    return null;
  }
  return {
    id: data.sharedId,
    action: response.actionIdentifier as 'accept' | 'decline',
  };
}
