import React, { createContext, useContext, useState, useEffect } from 'react';
import { Alert, Platform } from 'react-native';
import { ReminderItem } from '../types/reminder';
import {
  createReminder,
  deleteReminder as deleteReminderRequest,
  listReminders,
  updateReminder,
} from '../api/reminders';
import {
  cancelReminderNotification,
  notifyReminderSaved,
  rescheduleSavedReminders,
  scheduleReminderNotification,
} from '../notifications/reminders';

export const STORAGE_KEY = '@lifeos_unified_reminders_v1';

const isOverdue = (reminder: ReminderItem) => {
  if (reminder.completed) return false;
  if (reminder.dueAt) {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return new Date(reminder.dueAt).getTime() < start.getTime();
  }
  return reminder.time.includes('Yesterday') || reminder.time.startsWith('Overdue');
};

interface ReminderContextType {
  reminders: ReminderItem[];
  addReminder: (item: Omit<ReminderItem, 'id'>) => Promise<ReminderItem>;
  toggleComplete: (id: string) => void;
  completeReminder: (id: string) => void;
  deleteReminder: (id: string) => void;
  activeCount: number;
  todayCount: number;
  upcomingCount: number;
  overdueCount: number;
  doneCount: number;
  totalTodayAndDone: number;
  progressRatio: number;
  nextReminder: { title: string; time: string };
}

const ReminderContext = createContext<ReminderContextType | null>(null);

export const ReminderProvider: React.FC<{
  children: React.ReactNode;
  userId?: string | null;
}> = ({ children, userId }) => {
  const [reminders, setReminders] = useState<ReminderItem[]>([]);

  useEffect(() => {
    if (!userId) {
      setReminders([]);
      return;
    }

    let cancelled = false;
    listReminders()
      .then((items) => {
        if (cancelled) return;
        setReminders(items);
        rescheduleSavedReminders(items).catch((e) =>
          console.warn('Could not schedule reminders', e)
        );
      })
      .catch((e) => console.error('Error loading reminders', e));

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const addReminder = async (item: Omit<ReminderItem, 'id'>) => {
    const created = await createReminder(item);
    setReminders((prev) =>
      [...prev, created].sort(
        (a, b) => new Date(a.dueAt ?? 0).getTime() - new Date(b.dueAt ?? 0).getTime()
      )
    );
    notifyReminderSaved(created)
      .then((notified) => {
        if (notified || Platform.OS === 'web') return;
        Alert.alert(
          'Reminder saved',
          'Allow notifications so your phone can play a sound when this reminder is due.'
        );
      })
      .catch((e) => console.error('Error notifying reminder', e));
    return created;
  };

  const toggleComplete = (id: string) => {
    const current = reminders.find((reminder) => reminder.id === id);
    if (!current) return;
    const completed = !current.completed;
    setReminders((prev) =>
      prev.map((reminder) => (reminder.id === id ? { ...reminder, completed } : reminder))
    );
    updateReminder(id, { completed }).catch((e) => {
      console.error('Error updating reminder', e);
      setReminders((prev) =>
        prev.map((reminder) =>
          reminder.id === id ? { ...reminder, completed: current.completed } : reminder
        )
      );
    });
    const notificationUpdate = completed
      ? cancelReminderNotification(id)
      : scheduleReminderNotification({ ...current, completed: false });
    notificationUpdate.catch((e) => console.error('Error scheduling reminder', e));
  };

  const completeReminder = (id: string) => {
    const current = reminders.find((reminder) => reminder.id === id);
    if (!current?.completed) {
      setReminders((prev) =>
        prev.map((reminder) => (reminder.id === id ? { ...reminder, completed: true } : reminder))
      );
      updateReminder(id, { completed: true }).catch((e) => {
        console.error('Error completing reminder', e);
        if (!current) return;
        setReminders((prev) =>
          prev.map((reminder) =>
            reminder.id === id ? { ...reminder, completed: current.completed } : reminder
          )
        );
      });
    }
    cancelReminderNotification(id).catch((e) => console.warn('Could not cancel reminder notification', e));
  };

  const deleteReminder = (id: string) => {
    const previous = reminders;
    setReminders((prev) => prev.filter((reminder) => reminder.id !== id));
    deleteReminderRequest(id).catch((e) => {
      const message = e instanceof Error ? e.message : '';
      if (message === 'Reminder not found') return;
      console.error('Error deleting reminder', e);
      setReminders(previous);
    });
    cancelReminderNotification(id).catch((e) => console.warn('Could not cancel reminder notification', e));
  };

  const activeCount = reminders.filter((r) => !r.completed).length;
  const todayCount = reminders.filter(
    (r) => r.section === 'Today' && !r.completed && !isOverdue(r)
  ).length;
  const upcomingCount = reminders.filter(
    (r) => (r.section === 'Tomorrow' || r.section === 'This week' || r.section === 'Later') && !r.completed
  ).length;
  const overdueCount = reminders.filter(isOverdue).length;
  const doneCount = reminders.filter((r) => r.completed).length;

  const totalTodayAndDone = todayCount + doneCount || 1;
  const progressRatio = doneCount / totalTodayAndDone;

  const nextUpcoming =
    reminders.find((r) => !r.completed && r.section === 'Today' && !isOverdue(r)) ||
    reminders.find((r) => !r.completed && !isOverdue(r));

  const nextReminder = nextUpcoming
    ? {
        title: nextUpcoming.title,
        time:
          nextUpcoming.section === 'Today'
            ? `Today at ${nextUpcoming.time}`
            : nextUpcoming.section === 'Tomorrow'
              ? `Tomorrow at ${nextUpcoming.time}`
              : nextUpcoming.time,
      }
    : { title: 'No pending reminders', time: 'All caught up!' };

  return (
    <ReminderContext.Provider
      value={{
        reminders,
        addReminder,
        toggleComplete,
        completeReminder,
        deleteReminder,
        activeCount,
        todayCount,
        upcomingCount,
        overdueCount,
        doneCount,
        totalTodayAndDone,
        progressRatio,
        nextReminder,
      }}
    >
      {children}
    </ReminderContext.Provider>
  );
};

export const useReminders = () => {
  const ctx = useContext(ReminderContext);
  if (!ctx) {
    throw new Error('useReminders must be used within a ReminderProvider');
  }
  return ctx;
};
