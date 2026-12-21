import { Link } from 'react-router-dom'
import { CalendarPlus } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { formatDateRange, formatDays } from '../../utils/formatters'
import { leavePaths } from '../../utils/leave'
import { buttonClass } from '../common/buttonStyles'
import Panel from '../common/Panel'
import StatCard from './StatCard'

export default function MyLeaveCards({ leave, year, title = 'Your leave' }) {
  const { user } = useAuth()
  const paths = leavePaths(user.role)
  const upcoming = leave.upcoming_leave

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-fg">
          {title} <span className="font-normal text-fg-2">· {year}, paid leave types</span>
        </h2>
        <div className="flex gap-2">
          <Link to={paths.balance} className={buttonClass({ variant: 'secondary' })}>
            View balance
          </Link>
          <Link to={paths.apply} className={buttonClass()}>
            <CalendarPlus size={16} aria-hidden="true" /> Apply for leave
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total leave allocated" value={formatDays(leave.allocated_days)} hint="days" />
        <StatCard label="Leave used" value={formatDays(leave.used_days)} hint="days" tone="slate" />
        <StatCard label="Remaining leave" value={formatDays(leave.remaining_days)} hint="days" tone="green" />
        <StatCard
          label="Pending applications"
          value={leave.pending_applications}
          hint="waiting for a decision"
          tone="amber"
          to={paths.list}
        />
      </div>

      <Panel className="mt-4">
        <p className="text-[13px] text-fg-2">Next leave</p>
        {upcoming ? (
          <p className="mt-1 text-fg">
            <span className="font-semibold">{upcoming.leave_type}</span> ·{' '}
            {formatDateRange(upcoming.start_date, upcoming.end_date)} · {formatDays(upcoming.total_days)} working day(s)
          </p>
        ) : (
          <p className="mt-1 text-fg-2">You have no approved leave coming up.</p>
        )}
      </Panel>
    </section>
  )
}