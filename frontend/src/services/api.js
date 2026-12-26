import axios from 'axios'
import { getCookie } from '../utils/cookies'

// How long to wait for the server. Free hosting puts an idle server to sleep and takes about a minute to wake it,
// so production sets VITE_API_TIMEOUT_MS=60000. Development keeps the short default.
const timeout = Number(import.meta.env.VITE_API_TIMEOUT_MS) || 10000

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout,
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