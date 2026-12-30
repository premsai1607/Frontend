import { apiClient } from './client'

export function loginAdmin(email, password) {
  return apiClient('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function getAdminProfile() {
  return apiClient('/admin/me')
}

export function changeAdminPassword(currentPassword, newPassword) {
  return apiClient('/admin/me/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  })
}

export function logoutEverywhere() {
  return apiClient('/admin/me/logout-everywhere', { method: 'POST' })
}
