import { apiRequest } from './client';

export type AppNotification = {
  id: string;
  kind: 'friend_request' | 'shared_reminder' | 'remind' | 'reminder';
  title: string;
  body: string;
  at: string;
};

function request<T>(path: string): Promise<T> {
  return apiRequest<T>(path, { signedOutMessage: 'Sign in to see notifications' });
}

export function listNotifications() {
  return request<{ items: AppNotification[] }>('/notifications');
}
