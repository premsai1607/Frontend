import { AuthRequestError, getApiBaseUrl, loadSession } from './auth';

type SessionListener = (reason: 'expired' | 'suspended') => void;

const listeners = new Set<SessionListener>();

/** App.tsx subscribes so an expired or suspended session sends the user back to sign-in. */
export function onSessionEnded(listener: SessionListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const notifySessionEnded = (reason: 'expired' | 'suspended') => {
  listeners.forEach((listener) => listener(reason));
};

/**
 * Signed-in request to the API. Parses JSON, turns API errors into AuthRequestError,
 * and ends the session when the server says the token is no longer valid.
 */
export async function apiRequest<T>(
  path: string,
  init: RequestInit & { signedOutMessage?: string } = {}
): Promise<T> {
  const { signedOutMessage, ...requestInit } = init;
  const session = await loadSession();
  if (!session) throw new AuthRequestError(signedOutMessage ?? 'Please sign in again', 401);

  const isForm = typeof FormData !== 'undefined' && requestInit.body instanceof FormData;
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...requestInit,
    headers: {
      Authorization: `Bearer ${session.token}`,
      ...(requestInit.body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...requestInit.headers,
    },
  });

  if (response.status === 204) return undefined as T;

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) notifySessionEnded('expired');
    if (response.status === 403 && body?.error?.details?.code === 'ACCOUNT_SUSPENDED') {
      notifySessionEnded('suspended');
    }
    throw new AuthRequestError(
      body?.error?.message ?? 'Request failed',
      response.status,
      body?.error?.details
    );
  }
  return body as T;
}
