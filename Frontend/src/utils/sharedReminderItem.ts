import { ApiSharedReminder } from '../api/sharedReminders';
import { ReminderItem, ReminderSection } from '../types/reminder';

import { COLORS } from '../theme';
const startOfDay = (offsetDays: number) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return date;
};

const sectionForDate = (date: Date): ReminderSection => {
  const time = date.getTime();
  if (time < startOfDay(1).getTime()) return 'Today';
  if (time < startOfDay(2).getTime()) return 'Tomorrow';
  if (time < startOfDay(7).getTime()) return 'This week';
  return 'Later';
};

const formatDateLabel = (date: Date) => {
  const day = date.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
  if (date >= startOfDay(0) && date < startOfDay(1)) return `Today, ${day}`;
  if (date >= startOfDay(1) && date < startOfDay(2)) return `Tomorrow, ${day}`;
  return date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
};

export function sharedReminderToItem(reminder: ApiSharedReminder): ReminderItem {
  const due = new Date(reminder.dueAt);
  const from = reminder.person.name || `@${reminder.person.username}`;
  return {
    id: `shared-${reminder.id}`,
    sharedId: reminder.id,
    sharedFrom: from,
    title: reminder.title,
    time: due.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
    section: sectionForDate(due),
    category: 'Personal',
    categoryIcon: 'person-outline',
    categoryBg: COLORS.brandSoft,
    categoryColor: COLORS.brand,
    priority: 'Medium',
    priorityColor: '#F59E0B',
    completed: reminder.status === 'Done',
    date: formatDateLabel(due),
    dueAt: reminder.dueAt,
    note: `From ${from}`,
  };
}
