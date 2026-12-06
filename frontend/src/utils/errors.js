
// Turns any Axios error into one readable sentence for a toast or form message.
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error?.response) {
    return 'Cannot reach the server. Check your connection and try again.'
  }
  const data = error.response.data
  if (typeof data === 'string' || data == null) return fallback // e.g. an HTML error page
  if (Array.isArray(data)) return typeof data[0] === 'string' ? data[0] : fallback
  if (typeof data.detail === 'string') return data.detail
  const first = Object.values(data).flat()[0]
  return typeof first === 'string' ? first : fallback
}

// Shows server-side field errors (for example {"email": ["..."]}) under the matching
// form fields. Returns true if at least one field error was displayed.
export function applyFieldErrors(error, setError, fields) {
  const data = error?.response?.data
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false

  let applied = false
  for (const [name, messages] of Object.entries(data)) {
    if (!fields.includes(name)) continue
    const message = Array.isArray(messages) ? messages[0] : messages
    if (typeof message === 'string') {
      setError(name, { type: 'server', message })
      applied = true
    }
  }
  return applied
}