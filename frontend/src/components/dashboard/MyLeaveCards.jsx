import { Link } from 'react-router-dom'
import { CalendarCheck2, CalendarPlus, Clock, Hourglass, Wallet } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { formatDateRange, formatDays } from '../../utils/formatters'
import { leavePaths } from '../../utils/leave'
import Button from '../common/Button'
import StatCard from './StatCard'

export default function MyLeaveCards({ leave, year, title = 'Your leave' }) {
  const { user } = useAuth()
  const paths = leavePaths(user.role)
  const upcoming = leave.upcoming_leave

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold text-slate-900">
          {title} <span className="font-normal text-slate-500">· {year}, paid leave types</span>
        </h3>
        <div className="flex gap-2">
          <Link to={paths.balance}>
            <Button variant="secondary">View balance</Button>
          </Link>
          <Link to={paths.apply}>
            <Button>
              <CalendarPlus size={16} /> Apply for leave
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Wallet} label="Total leave allocated" value={formatDays(leave.allocated_days)} hint="days" />
        <StatCard icon={CalendarCheck2} label="Leave used" value={formatDays(leave.used_days)} hint="days" tone="slate" />
        <StatCard icon={Hourglass} label="Remaining leave" value={formatDays(leave.remaining_days)} hint="days" tone="green" />
        <StatCard
          icon={Clock}
          label="Pending applications"
          value={leave.pending_applications}
          hint="waiting for a decision"
          tone="amber"
          to={paths.list}
        />
      </div>

      <div className="mt-4 rounded-2xl bg-white p-5 shadow-sm">
        <p className="text-sm font-medium text-slate-500">Next leave</p>
        {upcoming ? (
          <p className="mt-1 text-slate-900">
            <span className="font-semibold">{upcoming.leave_type}</span> ·{' '}
            {formatDateRange(upcoming.start_date, upcoming.end_date)} · {formatDays(upcoming.total_days)} working day(s)
          </p>
        ) : (
          <p className="mt-1 text-slate-600">You have no approved leave coming up.</p>
        )}
      </div>
    </section>
  )
}