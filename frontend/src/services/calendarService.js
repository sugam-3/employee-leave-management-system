import { cleanParams } from '../utils/params'
import api from './api'

const unwrap = (response) => response.data

// ---- calendars: one month per request ----
export const getMyCalendar = (params) =>
  api.get('/calendar/my/', { params: cleanParams(params) }).then(unwrap)
export const getTeamCalendar = (params) =>
  api.get('/calendar/team/', { params: cleanParams(params) }).then(unwrap)
export const getOrganizationCalendar = (params) =>
  api.get('/calendar/organization/', { params: cleanParams(params) }).then(unwrap)

// ---- holidays ----
export const listHolidays = (params = {}) =>
  api.get('/holidays/', { params: cleanParams(params) }).then(unwrap)
export const createHoliday = (payload) => api.post('/holidays/', payload).then(unwrap)
export const updateHoliday = (id, payload) => api.patch(`/holidays/${id}/`, payload).then(unwrap)
export const deleteHoliday = (id) => api.delete(`/holidays/${id}/`)