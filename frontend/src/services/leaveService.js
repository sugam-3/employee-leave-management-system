import { cleanParams } from '../utils/params'
import api from './api'

const unwrap = (response) => response.data

// ---- leave types and settings ----
export const listLeaveTypes = (params = {}) =>
  api.get('/leave-types/', { params: cleanParams(params) }).then(unwrap)
export const createLeaveType = (payload) => api.post('/leave-types/', payload).then(unwrap)
export const updateLeaveType = (id, payload) => api.patch(`/leave-types/${id}/`, payload).then(unwrap)
export const deactivateLeaveType = (id) => api.delete(`/leave-types/${id}/`)

export const getOrganizationSettings = () => api.get('/settings/organization/').then(unwrap)
export const updateOrganizationSettings = (payload) =>
  api.patch('/settings/organization/', payload).then(unwrap)

// ---- balances ----
export const getMyBalances = (year) => api.get('/leave-balances/my/', { params: { year } }).then(unwrap)
export const listBalances = (params = {}) =>
  api.get('/leave-balances/', { params: cleanParams(params) }).then(unwrap)
export const allocateBalances = (payload) => api.post('/leave-balances/allocate/', payload).then(unwrap)
export const updateBalance = (id, allocatedDays) =>
  api.patch(`/leave-balances/${id}/`, { allocated_days: allocatedDays }).then(unwrap)

// ---- applications ----
export const previewLeave = (params) => api.post('/leave-applications/preview/', params).then(unwrap)

// formData carries the fields and (optionally) the supporting document
export const submitLeave = (formData) =>
  api
    .post('/leave-applications/', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
    .then(unwrap)

export const listMyApplications = (params = {}) =>
  api.get('/leave-applications/my/', { params: cleanParams(params) }).then(unwrap)
export const listApplications = (params = {}) =>
  api.get('/leave-applications/', { params: cleanParams(params) }).then(unwrap)
export const getApplication = (id) => api.get(`/leave-applications/${id}/`).then(unwrap)
export const cancelApplication = (id, remarks = '') =>
  api.patch(`/leave-applications/${id}/cancel/`, { remarks }).then(unwrap)

const EXTENSIONS = { 'application/pdf': '.pdf', 'image/png': '.png', 'image/jpeg': '.jpg' }

// The document is private, so it is fetched with the login cookie and saved from memory.
export async function downloadAttachment(id) {
  const response = await api.get(`/leave-applications/${id}/attachment/`, { responseType: 'blob' })
  const extension = EXTENSIONS[response.data.type] || ''
  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url
  link.download = `leave-${id}-document${extension}`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}