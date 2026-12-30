const API_URL = import.meta.env.VITE_API_URL || '/api/v1'
export const SESSION_KEY = 'admin.session'
export const SESSION_ENDED_EVENT = 'admin:session-ended'

export class ApiRequestError extends Error {
  constructor(message, status, details) {
    super(message)
    this.status = status
    this.details = details
  }
}

// Admin sessions live in sessionStorage: they end when the tab closes and are not shared across tabs.
export function readSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function writeSession(session) {
  if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
  else sessionStorage.removeItem(SESSION_KEY)
  // Clear sessions saved by older versions of the panel.
  localStorage.removeItem(SESSION_KEY)
}

export async function apiClient(path, options = {}) {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const token = readSession()?.token
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_URL}${path}`, { ...options, headers })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    // A rejected token (expired, password changed, signed out elsewhere) ends the session.
    if (response.status === 401 && token) {
      window.dispatchEvent(new Event(SESSION_ENDED_EVENT))
    }
    throw new ApiRequestError(
      body?.error?.message || `Request failed (${response.status})`,
      response.status,
      body?.error?.details,
    )
  }
  if (response.status === 204) return null
  return response.json()
}

export function query(params) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}
