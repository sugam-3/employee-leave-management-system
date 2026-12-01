import api from './api'

export const ensureCsrf = () => api.get('/auth/csrf/')

export async function login(email, password) {
  const { data } = await api.post('/auth/login/', { email, password })
  return data.user
}

export const logout = () => api.post('/auth/logout/')

export async function getMe() {
  const { data } = await api.get('/auth/me/')
  return data
}

export const changePassword = (payload) => api.post('/auth/change-password/', payload)
export const forgotPassword = (email) => api.post('/auth/forgot-password/', { email })
export const resetPassword = (payload) => api.post('/auth/reset-password/', payload)