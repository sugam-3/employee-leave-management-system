// Turns any Axios error into one readable sentence for a toast or form message.
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error?.response) {
    return 'Cannot reach the server. Check your connection and try again.'
  }
  const data = error.response.data
  if (typeof data === 'string') return fallback // e.g. an HTML error page
  if (data?.detail) return data.detail
  if (data && typeof data === 'object') {
    const first = Object.values(data).flat()[0]
    if (typeof first === 'string') return first
  }
  return fallback
}