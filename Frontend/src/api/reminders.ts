import { apiRequest } from './client';
import {
  PriorityLevel,
  ReminderCategory,
  ReminderItem,
  ReminderSection,
} from '../types/reminder';

import { COLORS, CATEGORY_COLORS } from '../theme';
export type ApiReminder = {
  id: string;
  title: string;
  dueAt: string;
  category: Exclude<ReminderCategory, 'All'>;
  priority: PriorityLevel;
  repeat: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  amount: number | null;
  note: string | null;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
};

const CATEGORY_STYLES: Record<
  Exclude<ReminderCategory, 'All'>,
  { bg: string; color: string; icon: string }
> = {
  Bills: { ...CATEGORY_COLORS.Bills, icon: 'flash' },
  Personal: { ...CATEGORY_COLORS.Personal, icon: 'heart-outline' },
  Work: { ...CATEGORY_COLORS.Work, icon: 'briefcase-outline' },
  Health: { ...CATEGORY_COLORS.Health, icon: 'medkit-outline' },
  Recharge: { ...CATEGORY_COLORS.Recharge, icon: 'phone-portrait-outline' },
  Shopping: { ...CATEGORY_COLORS.Shopping, icon: 'cart-outline' },
};

const PRIORITY_COLORS: Record<PriorityLevel, string> = {
  High: COLORS.badge,
  Medium: '#F59E0B',
  Low: '#10B981',
};

const REPEAT_LABELS: Record<ApiReminder['repeat'], string> = {
  none: 'Never',
  daily: 'Daily',
  weekly: 'Every week',
  monthly: 'Every month',
  yearly: 'Every year',
};

const REPEAT_VALUES: Record<string, ApiReminder['repeat']> = {
  Never: 'none',
  Daily: 'daily',
  'Every week': 'weekly',
  'Every month': 'monthly',
  'Every year': 'yearly',
};

function request<T>(path: string, init?: RequestInit): Promise<T> {
  return apiRequest<T>(path, { ...init, signedOutMessage: 'Sign in to manage reminders' });
}

const startOfDay = (offsetDays: number) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return date;
};

const clockLabel = (date: Date) =>
  date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export function toReminderItem(reminder: ApiReminder): ReminderItem {
  const due = new Date(reminder.dueAt);
  const today = startOfDay(0);
  const tomorrow = startOfDay(1);
  const dayAfter = startOfDay(2);
  const nextWeek = startOfDay(7);
  const style = CATEGORY_STYLES[reminder.category];

  let section: ReminderSection = 'Later';
  let time = `${due.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })}, ${clockLabel(due)}`;

  if (due < today) {
    section = 'Today';
    const yesterday = startOfDay(-1);
    time = due >= yesterday ? `Yesterday, ${clockLabel(due)}` : `Overdue, ${time}`;
  } else if (due < tomorrow) {
    section = 'Today';
    time = clockLabel(due);
  } else if (due < dayAfter) {
    section = 'Tomorrow';
    time = clockLabel(due);
  } else if (due < nextWeek) {
    section = 'This week';
  }

  return {
    id: reminder.id,
    title: reminder.title,
    time,
    section,
    category: reminder.category,
    categoryIcon: style.icon,
    categoryBg: style.bg,
    categoryColor: style.color,
    priority: reminder.priority,
    priorityColor: PRIORITY_COLORS[reminder.priority],
    completed: reminder.completed,
    recurring: reminder.repeat !== 'none',
    repeatInterval: REPEAT_LABELS[reminder.repeat],
    amount: reminder.amount == null ? undefined : `₹${reminder.amount.toLocaleString('en-IN')}`,
    note: reminder.note ?? undefined,
    dueAt: reminder.dueAt,
  };
}

const parseClock = (label: string) => {
  const match = label.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!match) return { hours: 9, minutes: 0 };
  let hours = Number(match[1]) % 12;
  if (match[3].toUpperCase() === 'PM') hours += 12;
  return { hours, minutes: Number(match[2]) };
};

export function dueAtFromReminder(item: Omit<ReminderItem, 'id'>) {
  if (item.dueAt) return new Date(item.dueAt);

  const due = startOfDay(0);
  if (item.section === 'Tomorrow') due.setDate(due.getDate() + 1);
  if (item.section === 'This week') {
    const friday = 5;
    let delta = (friday - due.getDay() + 7) % 7;
    if (delta === 0) delta = 7;
    due.setDate(due.getDate() + delta);
  }
  if (item.section === 'Later') due.setDate(due.getDate() + 7);

  const { hours, minutes } = parseClock(item.time);
  due.setHours(hours, minutes, 0, 0);
  return due;
}

const parseAmount = (item: Omit<ReminderItem, 'id'>) => {
  const source = item.amount ?? item.title;
  const match = source.match(/₹\s*([\d,]+(?:\.\d+)?)/);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(value) ? value : null;
};

export function listReminders() {
  return request<ApiReminder[]>('/reminders').then((reminders) => reminders.map(toReminderItem));
}

export function createReminder(item: Omit<ReminderItem, 'id'>) {
  const category = item.category === 'All' ? 'Personal' : item.category;
  return request<ApiReminder>('/reminders', {
    method: 'POST',
    body: JSON.stringify({
      title: item.title,
      dueAt: dueAtFromReminder(item).toISOString(),
      category,
      priority: item.priority,
      repeat: REPEAT_VALUES[item.repeatInterval ?? 'Never'] ?? 'none',
      amount: parseAmount(item),
      note: item.note ?? null,
      completed: item.completed,
    }),
  }).then(toReminderItem);
}

export function updateReminder(id: string, input: { completed?: boolean; title?: string }) {
  return request<ApiReminder>(`/reminders/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  }).then(toReminderItem);
}

export function deleteReminder(id: string) {
  return request<void>(`/reminders/${id}`, { method: 'DELETE' });
}
