import { apiRequest } from './client';
import { PublicUser } from './connections';

export type ReportReason = 'SPAM' | 'HARASSMENT' | 'INAPPROPRIATE' | 'IMPERSONATION' | 'OTHER';

export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: 'SPAM', label: 'Spam or unwanted reminders' },
  { value: 'HARASSMENT', label: 'Harassment or bullying' },
  { value: 'INAPPROPRIATE', label: 'Inappropriate content' },
  { value: 'IMPERSONATION', label: 'Pretending to be someone else' },
  { value: 'OTHER', label: 'Something else' },
];

const signedOutMessage = 'Sign in to manage blocked people';

export function listBlockedUsers() {
  return apiRequest<PublicUser[]>('/safety/blocks', { signedOutMessage });
}

export function blockUser(username: string) {
  return apiRequest<PublicUser>('/safety/blocks', {
    method: 'POST',
    body: JSON.stringify({ username }),
    signedOutMessage,
  });
}

export function unblockUser(username: string) {
  return apiRequest<void>(`/safety/blocks/${encodeURIComponent(username)}`, {
    method: 'DELETE',
    signedOutMessage,
  });
}

export function reportUser(input: {
  username: string;
  reason: ReportReason;
  details?: string;
  block?: boolean;
}) {
  return apiRequest<{ id: string; blocked: boolean }>('/safety/reports', {
    method: 'POST',
    body: JSON.stringify(input),
    signedOutMessage,
  });
}
