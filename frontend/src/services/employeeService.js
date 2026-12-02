import { cleanParams } from '../utils/params'
import api from './api'

export const listEmployees = (params = {}) =>
  api.get('/employees/', { params: cleanParams(params) }).then((response) => response.data)

export const getEmployee = (id) => api.get(`/employees/${id}/`).then((response) => response.data)

export const createEmployee = (payload) =>
  api.post('/employees/', payload).then((response) => response.data)

export const updateEmployee = (id, payload) =>
  api.patch(`/employees/${id}/`, payload).then((response) => response.data)

// The backend turns DELETE into "deactivate"; nothing is removed from the database.
export const deactivateEmployee = (id) => api.delete(`/employees/${id}/`)