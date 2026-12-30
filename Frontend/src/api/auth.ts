import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { UserProfile } from '../types/reminder';

const SESSION_KEY = 'auth.session';

export type UsernameCheck = {
  username: string;
  available: boolean;
  suggestions: string[];
};

export type AuthUser = {
  id: string;
  name: string;
  username: string;
  email: string;
  avatarUrl: string | null;
};

export type AuthResult = {
  token: string;
  user: AuthUser;
};

export class AuthRequestError extends Error {
  status: number;
  details?: { field?: string; suggestions?: string[] };

  constructor(message: string, status: number, details?: { field?: string; suggestions?: string[] }) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function getApiBaseUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (configured) {
    // Release builds must talk to the API over HTTPS: passwords and tokens travel in these requests.
    if (!__DEV__ && !configured.startsWith('https://')) {
      throw new Error('EXPO_PUBLIC_API_URL must use https:// in release builds');
    }
    return configured;
  }
  if (!__DEV__) {
    throw new Error('Set EXPO_PUBLIC_API_URL to your https:// API address before building a release');
  }
  if (Platform.OS === 'web') return 'http://localhost:4000/api/v1';

  const hostUri = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  const host = hostUri?.split(':')[0];
  return `http://${host || 'localhost'}:4000/api/v1`;
}

async function readJson(response: Response, fallback: string) {
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AuthRequestError(body?.error?.message ?? fallback, response.status, body?.error?.details);
  }
  return body;
}

export async function checkUsername(username: string, name: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ username });
  if (name.trim()) params.set('name', name.trim());

  const response = await fetch(`${getApiBaseUrl()}/auth/username-available?${params}`, { signal });
  if (!response.ok) {
    throw new Error('Could not check username');
  }
  return (await response.json()) as UsernameCheck;
}

async function postAuth(path: string, input: object, fallback: string) {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AuthRequestError(body?.error?.message ?? fallback, response.status, body?.error?.details);
  }
  return body as AuthResult;
}

export async function requestSignupCode(input: {
  name: string;
  username: string;
  email: string;
  password: string;
}) {
  const response = await fetch(`${getApiBaseUrl()}/auth/signup/send-code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AuthRequestError(body?.error?.message ?? 'Could not send the code', response.status, body?.error?.details);
  }
  return body as { sent: true; email: string };
}

export function verifySignupCode(input: { email: string; code: string }) {
  return postAuth('/auth/signup/verify', input, 'Could not verify the code');
}

export function login(input: { identifier: string; password: string }) {
  return postAuth('/auth/login', input, 'Could not sign in');
}

export async function requestPasswordReset(email: string) {
  const response = await fetch(`${getApiBaseUrl()}/auth/password/forgot`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  return (await readJson(response, 'Could not send the reset code')) as { sent: true; email: string };
}

export function resetPassword(input: { email: string; code: string; password: string }) {
  return postAuth('/auth/password/reset', input, 'Could not reset the password');
}

/** Same rules as the API: 8+ characters with at least one letter and one number. */
export function getPasswordError(password: string) {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (password.length > 128) return 'Password must be 128 characters or fewer.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must contain at least one letter and one number.';
  }
  return null;
}

export function resolveAvatarUrl(avatarUrl: string | null | undefined) {
  if (!avatarUrl) return undefined;
  if (/^(https?:|file:|blob:|data:)/.test(avatarUrl)) return avatarUrl;
  try {
    const origin = getApiBaseUrl().replace(/\/api\/v1$/, '');
    return `${origin}${avatarUrl.startsWith('/') ? avatarUrl : `/${avatarUrl}`}`;
  } catch {
    return undefined;
  }
}

export function toUserProfile(user: AuthUser): UserProfile {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    avatarUri: resolveAvatarUrl(user.avatarUrl),
  };
}

export async function updateStoredUser(user: AuthUser) {
  const session = await loadSession();
  if (!session) return;
  await saveSession({ token: session.token, user }, persisted);
}

// "Remember me" off keeps the session in memory only, so it ends when the app is closed.
let memorySession: AuthResult | null = null;
let persisted = true;

// The token is kept in the device keystore (Android Keystore / iOS Keychain), not plain storage.
const useSecureStore = Platform.OS !== 'web';

async function writeStored(value: string) {
  if (useSecureStore) await SecureStore.setItemAsync(SESSION_KEY, value);
  else await AsyncStorage.setItem(SESSION_KEY, value);
}

async function readStored() {
  if (!useSecureStore) return AsyncStorage.getItem(SESSION_KEY);
  const secure = await SecureStore.getItemAsync(SESSION_KEY);
  if (secure) return secure;
  // One-time move of sessions saved by older versions of the app.
  const legacy = await AsyncStorage.getItem(SESSION_KEY);
  if (legacy) {
    await SecureStore.setItemAsync(SESSION_KEY, legacy);
    await AsyncStorage.removeItem(SESSION_KEY);
  }
  return legacy;
}

async function removeStored() {
  if (useSecureStore) await SecureStore.deleteItemAsync(SESSION_KEY).catch(() => undefined);
  await AsyncStorage.removeItem(SESSION_KEY);
}

/** Swaps in a new token (after a password change) and keeps the current "remember me" choice. */
export function replaceSession(session: AuthResult) {
  return saveSession(session, persisted);
}

export async function saveSession(session: AuthResult, remember = true) {
  memorySession = session;
  persisted = remember;
  if (remember) await writeStored(JSON.stringify(session));
  else await removeStored();
}

export async function loadSession() {
  if (memorySession) return memorySession;
  const raw = await readStored();
  if (!raw) return null;
  try {
    const session = JSON.parse(raw) as AuthResult;
    if (!session?.token || !session.user?.id) return null;
    memorySession = session;
    persisted = true;
    return session;
  } catch {
    return null;
  }
}

export async function clearSession() {
  memorySession = null;
  persisted = true;
  await removeStored();
}
