import { useState } from 'react'
import { Bell, CheckCheck } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import EmptyState from '../../components/common/EmptyState'
import Panel from '../../components/common/Panel'
import { ErrorBlock, LoadingBlock } from '../../components/common/QueryStates'
import SegmentedControl from '../../components/common/SegmentedControl'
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
const VIEW_OPTIONS = [
  { value: false, label: 'All' },
  { value: true, label: 'Unread' },
]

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

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          label="Show notifications"
          options={VIEW_OPTIONS}
          value={onlyUnread}
          onChange={(value) => {
            setOnlyUnread(value)
            setPage(1)
          }}
        />
        <Button variant="secondary" size="sm" onClick={markAllRead} loading={marking}>
          <CheckCheck size={15} aria-hidden="true" /> Mark all as read
        </Button>
      </div>

      <Panel padded={false} className="overflow-hidden">
        {!data && loading && <LoadingBlock label="Loading notifications..." />}

        {error && <ErrorBlock message={error} onRetry={reload} />}

        {!error && data && rows.length === 0 && (
          <EmptyState
            icon={Bell}
            title={onlyUnread ? 'No unread notifications' : 'No notifications yet'}
            message="You will see updates about your leave requests and approvals here."
          />
        )}

        {!error && rows.length > 0 && (
          <ul className={`divide-y divide-line ${loading ? 'opacity-60' : ''}`}>
            {rows.map((notification) => (
              <li
                key={notification.id}
                className={`flex items-start gap-3 px-5 py-4 ${notification.is_read ? '' : 'bg-surface-subtle'}`}
              >
                <span
                  className={`mt-2 h-2 w-2 shrink-0 rounded-full ${notification.is_read ? 'bg-transparent' : 'bg-accent-mark'}`}
                  role="img"
                  aria-label={notification.is_read ? 'Read' : 'Unread'}
                />
                <div className="min-w-0 flex-1">
                  <p className={`text-sm ${notification.is_read ? 'text-fg' : 'font-semibold text-fg'}`}>
                    {notification.title}
                  </p>
                  <p className="mt-0.5 text-sm text-fg-2">{notification.message}</p>
                  <p className="mt-1 text-xs text-fg-2">{formatDateTime(notification.created_at)}</p>
                </div>
                {!notification.is_read && (
                  <Button variant="ghost" size="sm" onClick={() => markRead(notification)}>
                    Mark as read
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </Panel>
    </div>
  )
}