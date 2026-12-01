// Reads a cookie that JavaScript is allowed to see (the CSRF cookie).
// The auth cookies are HttpOnly, so this can never read them.
export function getCookie(name) {
  const match = document.cookie.split('; ').find((row) => row.startsWith(`${name}=`))
  return match ? decodeURIComponent(match.split('=')[1]) : null
}