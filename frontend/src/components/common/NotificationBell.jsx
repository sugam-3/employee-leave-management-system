import { Bell } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import useUnreadNotifications from '../../hooks/useUnreadNotifications'

export default function NotificationBell() {
  const { pathname } = useLocation()
  const base = `/${pathname.split('/')[1]}`
  const { count } = useUnreadNotifications()

  return (
    <Link
      to={`${base}/notifications`}
      aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
      className="relative rounded-lg p-2 text-fg-2 hover:bg-surface-2"
    >
      <Bell size={20} />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger-solid px-1 text-xs font-semibold text-on-accent">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}