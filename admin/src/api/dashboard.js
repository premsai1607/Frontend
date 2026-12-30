import { apiClient, query } from './client'

export function getDashboard() {
  return apiClient('/admin/dashboard')
}

export function listUsers({ q, status, page, pageSize } = {}) {
  return apiClient(`/admin/users${query({ q, status, page, pageSize })}`)
}

export function getUser(id) {
  return apiClient(`/admin/users/${encodeURIComponent(id)}`)
}

export function suspendUser(id, reason) {
  return apiClient(`/admin/users/${encodeURIComponent(id)}/suspend`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function reactivateUser(id) {
  return apiClient(`/admin/users/${encodeURIComponent(id)}/reactivate`, { method: 'POST' })
}

export function signOutUser(id) {
  return apiClient(`/admin/users/${encodeURIComponent(id)}/sign-out`, { method: 'POST' })
}

export function deleteUser(id) {
  return apiClient(`/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function listReports({ status, page, pageSize } = {}) {
  return apiClient(`/admin/reports${query({ status, page, pageSize })}`)
}

export function updateReport(id, input) {
  return apiClient(`/admin/reports/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function listAuditLog({ page, pageSize } = {}) {
  return apiClient(`/admin/audit-log${query({ page, pageSize })}`)
}
