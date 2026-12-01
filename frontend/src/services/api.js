import axios from 'axios'
import { getCookie } from '../utils/cookies'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 10000,
  withCredentials: true, // lets the browser send/receive the auth cookies
  headers: { 'Content-Type': 'application/json' },
})

// --- CSRF: copy the csrftoken cookie into a header on every state-changing request ---
const SAFE_METHODS = ['get', 'head', 'options']

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toLowerCase()
  if (!SAFE_METHODS.includes(method)) {
    const token = getCookie('csrftoken')
    if (token) config.headers['X-CSRFToken'] = token
  }
  return config
})

// --- Silent token refresh ---
let unauthorizedHandler = () => {}
export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler
}

// These endpoints must never trigger a refresh attempt
const NO_REFRESH = [
  '/auth/login/',
  '/auth/refresh/',
  '/auth/logout/',
  '/auth/csrf/',
  '/auth/forgot-password/',
  '/auth/reset-password/',
]

// Several requests can fail at once; they all wait for the same single refresh.
let refreshPromise = null
function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = api.post('/auth/refresh/').finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    const url = original?.url || ''
    const skip = NO_REFRESH.some((path) => url.includes(path))

    if (error.response?.status === 401 && original && !original._retry && !skip) {
      original._retry = true
      try {
        await refreshSession()
        return api(original) // repeat the request that failed
      } catch {
        unauthorizedHandler() // refresh failed: the session is really over
      }
    }
    return Promise.reject(error)
  },
)

export default api