export type PriorityLevel = 'High' | 'Medium' | 'Low';

export type ReminderCategory =
  | 'All'
  | 'Bills'
  | 'Personal'
  | 'Work'
  | 'Health'
  | 'Recharge'
  | 'Shopping';

export type ReminderSection = 'Today' | 'Tomorrow' | 'This week' | 'Later';

export interface ReminderItem {
  id: string;
  title: string;
  time: string;
  section: ReminderSection;
  category: ReminderCategory;
  categoryIcon?: string;
  categoryBg?: string;
  categoryColor?: string;
  priority: PriorityLevel;
  priorityColor: string;
  completed: boolean;
  recurring?: boolean;
  repeatInterval?: string;
  amount?: string;
  date?: string;
  note?: string;
  assignee?: string;
  dueAt?: string;
  sharedId?: string;
  sharedFrom?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  username: string;
  email: string;
  avatarUri?: string;
}

export interface AppUser {
  id?: string;
  username: string;
  name: string;
  color: string;
  bg: string;
  avatarUri?: string;
  requestId?: string;
}

export type ConnectionStatus = 'self' | 'connected' | 'outgoing' | 'incoming' | 'none';

export type MainTabType = 'home' | 'reminders' | 'shared' | 'friends';
