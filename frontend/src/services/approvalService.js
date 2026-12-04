import { cleanParams } from '../utils/params'
import api from './api'

const unwrap = (response) => response.data

export const listPending = (params = {}) =>
  api.get('/approvals/pending/', { params: cleanParams(params) }).then(unwrap)

export const listHistory = (params = {}) =>
  api.get('/approvals/history/', { params: cleanParams(params) }).then(unwrap)

// The request plus the employee's balance and whether YOU may decide it
export const getApproval = (id) => api.get(`/approvals/${id}/`).then(unwrap)

export const approveRequest = (id, remarks = '') =>
  api.post(`/approvals/${id}/approve/`, { remarks }).then(unwrap)

export const rejectRequest = (id, remarks) =>
  api.post(`/approvals/${id}/reject/`, { remarks }).then(unwrap)