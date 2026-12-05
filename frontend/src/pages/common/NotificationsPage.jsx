import { useState } from 'react'
import { Bell, CheckCheck, Loader2 } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import EmptyState from '../../components/common/EmptyState'
import Pagination from '../../components/tables/Pagination'
import useApiQuery from '../../hooks/useApiQuery'
import { NOTIFICATIONS_CHANGED } from '../../hooks/useUnreadNotifications'
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/notificationService'
import { getErrorMessage } from '../../utils/errors'
import { formatDateTime } from '../../utils/formatters'

const PAGE_SIZE = 10

export default function NotificationsPage() {
  const [onlyUnread, setOnlyUnread] = useState(false)
  const [page, setPage] = useState(1)
  const [marking, setMarking] = useState(false)

  const { data, loading, error, reload } = useApiQuery(listNotifications, {
    page,
    page_size: PAGE_SIZE,
    is_read: onlyUnread ? 'false' : '',
  })
  const rows = data?.results ?? []
  const count = data?.count ?? 0

  const afterChange = () => {
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED)) // refresh the bell in the top bar
    // If we just emptied a later page of the "unread" list, step back instead of asking for a missing page
    if (onlyUnread && rows.length === 1 && page > 1) setPage(page - 1)
    else reload()
  }

  const markRead = async (notification) => {
    try {
      await markNotificationRead(notification.id)
      afterChange()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const markAllRead = async () => {
    setMarking(true)
    try {
      const result = await markAllNotificationsRead()
      toast.success(result.updated ? `Marked ${result.updated} notification(s) as read.` : 'Nothing to mark.')
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED))
      setPage(1)
      reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setMarking(false)
    }
  }

  const tabClass = (active) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium ${active ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-100'}`

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            className={tabClass(!onlyUnread)}
            onClick={() => {
              setOnlyUnread(false)
              setPage(1)
            }}
          >
            All
          </button>
          <button
            className={tabClass(onlyUnread)}
            onClick={() => {
              setOnlyUnread(true)
              setPage(1)
            }}
          >
            Unread
          </button>
        </div>
        <Button variant="secondary" onClick={markAllRead} loading={marking}>
          <CheckCheck size={16} /> Mark all as read
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        {!data && loading && (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <Loader2 className="mr-2 animate-spin" size={18} /> Loading notifications...
          </div>
        )}

        {error && (
          <div className="p-8 text-center">
            <p className="text-red-600">{error}</p>
            <Button variant="secondary" className="mt-3" onClick={reload}>
              Try again
            </Button>
          </div>
        )}

        {!error && data && rows.length === 0 && (
          <EmptyState
            icon={Bell}
            title={onlyUnread ? 'No unread notifications' : 'No notifications yet'}
            message="You will see updates about your leave requests and approvals here."
          />
        )}

        {!error && rows.length > 0 && (
          <ul className={`divide-y divide-slate-100 ${loading ? 'opacity-60' : ''}`}>
            {rows.map((notification) => (
              <li
                key={notification.id}
                className={`flex items-start gap-3 px-5 py-4 ${notification.is_read ? '' : 'bg-blue-50/50'}`}
              >
                <span
                  className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${notification.is_read ? 'bg-transparent' : 'bg-primary'}`}
                  aria-label={notification.is_read ? 'Read' : 'Unread'}
                />
                <div className="min-w-0 flex-1">
                  <p className={`text-sm ${notification.is_read ? 'text-slate-700' : 'font-semibold text-slate-900'}`}>
                    {notification.title}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-600">{notification.message}</p>
                  <p className="mt-1 text-xs text-slate-400">{formatDateTime(notification.created_at)}</p>
                </div>
                {!notification.is_read && (
                  <Button variant="secondary" onClick={() => markRead(notification)}>
                    Mark as read
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </div>
    </div>
  )
}