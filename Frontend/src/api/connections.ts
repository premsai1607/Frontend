import { apiRequest } from './client';

export type PublicUser = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
};

export type FriendRequestItem = {
  id: string;
  createdAt: string;
  user: PublicUser;
};

export type FriendRequestLists = {
  incoming: FriendRequestItem[];
  outgoing: FriendRequestItem[];
};

function request<T>(path: string, init?: RequestInit): Promise<T> {
  return apiRequest<T>(path, { ...init, signedOutMessage: 'Sign in to manage friends' });
}

export function listFriends() {
  return request<PublicUser[]>('/connections');
}

export function listFriendRequests() {
  return request<FriendRequestLists>('/connections/requests');
}

export function searchPeople(query: string) {
  const params = new URLSearchParams({ q: query.trim() });
  return request<PublicUser[]>(`/users/search?${params}`);
}

export function sendFriendRequest(username: string) {
  return request<FriendRequestItem>('/connections/requests', {
    method: 'POST',
    body: JSON.stringify({ username }),
  });
}

export function acceptFriendRequest(id: string) {
  return request<PublicUser>(`/connections/requests/${id}/accept`, { method: 'POST' });
}

export function declineFriendRequest(id: string) {
  return request<void>(`/connections/requests/${id}/decline`, { method: 'POST' });
}

export function cancelFriendRequest(id: string) {
  return request<void>(`/connections/requests/${id}`, { method: 'DELETE' });
}

export function removeFriend(username: string) {
  return request<void>(`/connections/${encodeURIComponent(username)}`, { method: 'DELETE' });
}
