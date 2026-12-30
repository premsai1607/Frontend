import { apiClient } from './client'

export function listPlans() {
  return apiClient('/admin/plans')
}

export function createPlan(input) {
  return apiClient('/admin/plans', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updatePlan(id, input) {
  return apiClient(`/admin/plans/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export function deletePlan(id) {
  return apiClient(`/admin/plans/${id}`, {
    method: 'DELETE',
  })
}
