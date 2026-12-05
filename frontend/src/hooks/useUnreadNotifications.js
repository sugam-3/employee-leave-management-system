import { useEffect } from 'react'
import { getUnreadCount } from '../services/notificationService'
import useApiQuery from './useApiQuery'

// Pages dispatch this browser event after changing notifications, so the bell updates at once.
export const NOTIFICATIONS_CHANGED = 'elms:notifications-changed'
const POLL_MILLISECONDS = 60_000

export default function useUnreadNotifications() {
  const { data, reload } = useApiQuery(getUnreadCount, {})

  useEffect(() => {
    const timer = setInterval(reload, POLL_MILLISECONDS)
    window.addEventListener(NOTIFICATIONS_CHANGED, reload)
    window.addEventListener('focus', reload) // coming back to the tab refreshes the count
    return () => {
      clearInterval(timer)
      window.removeEventListener(NOTIFICATIONS_CHANGED, reload)
      window.removeEventListener('focus', reload)
    }
  }, [reload])

  return { count: data?.unread_count ?? 0 }
}