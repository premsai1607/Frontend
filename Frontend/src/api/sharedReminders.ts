import { apiRequest } from './client';
import { PublicUser } from './connections';

export type SharedReminderStatus = 'Sent' | 'Accepted' | 'Declined' | 'Done';

export type ApiSharedReminder = {
  id: string;
  title: string;
  dueAt: string;
  status: SharedReminderStatus;
  lastNudgedAt: string | null;
  createdAt: string;
  person: PublicUser;
};

function request<T>(path: string, init?: RequestInit): Promise<T> {
  return apiRequest<T>(path, { ...init, signedOutMessage: 'Sign in to share reminders' });
}

export function listSharedReminders(box: 'sent' | 'received') {
  return request<ApiSharedReminder[]>(`/shared-reminders?box=${box}`);
}

export function sendSharedReminder(input: {
  recipientUsername: string;
  title: string;
  dueAt: string;
}) {
  return request<ApiSharedReminder>('/shared-reminders', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateSharedReminderStatus(
  id: string,
  status: 'Accepted' | 'Declined' | 'Done'
) {
  return request<ApiSharedReminder>(`/shared-reminders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function remindSharedReminder(id: string) {
  return request<{ reminded: boolean }>(`/shared-reminders/${id}/remind`, { method: 'POST' });
}
