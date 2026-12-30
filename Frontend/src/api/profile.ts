import { Platform } from 'react-native';
import { AuthResult, AuthUser, loadSession, replaceSession, toUserProfile, updateStoredUser } from './auth';
import { apiRequest } from './client';

const signedOutMessage = 'Sign in to edit your profile';

async function storeUser(user: AuthUser) {
  await updateStoredUser(user);
  return toUserProfile(user);
}

export async function fetchProfile() {
  return storeUser(await apiRequest<AuthUser>('/users/me', { signedOutMessage }));
}

/** Email is not editable in the app: changing it needs a verified address, so it goes through support. */
export async function updateProfile(input: { name: string; username: string }) {
  const user = await apiRequest<AuthUser>('/users/me', {
    method: 'PATCH',
    body: JSON.stringify(input),
    signedOutMessage,
  });
  return storeUser(user);
}

export async function uploadProfilePhoto(asset: {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
}) {
  const form = new FormData();
  const name = asset.fileName || 'avatar.jpg';
  if (Platform.OS === 'web') {
    const blob = await fetch(asset.uri).then((response) => response.blob());
    const type = asset.mimeType || blob.type || 'image/jpeg';
    form.append('avatar', new File([blob], name, { type }));
  } else {
    form.append('avatar', {
      uri: asset.uri,
      name,
      type: asset.mimeType || 'image/jpeg',
    } as unknown as Blob);
  }

  const user = await apiRequest<AuthUser>('/users/me/avatar', {
    method: 'PUT',
    body: form,
    signedOutMessage,
  });
  return storeUser(user);
}

export async function removeProfilePhoto() {
  await apiRequest<void>('/users/me/avatar', { method: 'DELETE', signedOutMessage });
  const session = await loadSession();
  if (!session) throw new Error(signedOutMessage);
  return storeUser({ ...session.user, avatarUrl: null });
}

/** Changes the password. Every other device is signed out; this one gets a fresh token. */
export async function changePassword(currentPassword: string, newPassword: string) {
  const result = await apiRequest<AuthResult>('/users/me/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
    signedOutMessage,
  });
  await replaceSession(result);
  return toUserProfile(result.user);
}

/** Ends the session on every device, including this one. */
export function signOutEverywhere() {
  return apiRequest<void>('/users/me/sign-out-everywhere', { method: 'POST', signedOutMessage });
}

/** Permanently deletes the account and all its data on the server. */
export function deleteAccount(password: string) {
  return apiRequest<void>('/users/me', {
    method: 'DELETE',
    body: JSON.stringify({ password }),
    signedOutMessage,
  });
}
