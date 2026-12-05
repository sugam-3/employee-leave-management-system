import { cleanParams } from '../utils/params'
import api from './api'

const unwrap = (response) => response.data

export const listNotifications = (params = {}) =>
  api.get('/notifications/', { params: cleanParams(params) }).then(unwrap)
export const getUnreadCount = () => api.get('/notifications/unread-count/').then(unwrap)
export const markNotificationRead = (id) => api.patch(`/notifications/${id}/read/`).then(unwrap)
export const markAllNotificationsRead = () => api.post('/notifications/mark-all-read/').then(unwrap)