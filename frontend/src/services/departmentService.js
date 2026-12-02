import { cleanParams } from '../utils/params'
import api from './api'

export const listDepartments = (params = {}) =>
  api.get('/departments/', { params: cleanParams(params) }).then((response) => response.data)

export const createDepartment = (payload) =>
  api.post('/departments/', payload).then((response) => response.data)

export const updateDepartment = (id, payload) =>
  api.patch(`/departments/${id}/`, payload).then((response) => response.data)

// DELETE deactivates the department (blocked while it still has active employees).
export const deactivateDepartment = (id) => api.delete(`/departments/${id}/`)