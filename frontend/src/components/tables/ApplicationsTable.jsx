import { FileText, Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDate, formatDateTime, formatDays } from '../../utils/formatters'
import Button from '../common/Button'
import EmptyState from '../common/EmptyState'
import StatusBadge from '../common/StatusBadge'

function dateRange(application) {
  const { start_date: start, end_date: end } = application
  return start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`
}

export default function ApplicationsTable({
  rows,
  loading,
  error,
  onRetry,
  detailPath,
  showEmployee = false,
  showDecision = false,
  actionLabel = 'View',
  emptyMessage = 'No leave applications found.',
}) {
  // Number of header cells, so the loading / error / empty rows span the whole table
  const columns = 6 + Number(showEmployee) + Number(showDecision)

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            {showEmployee && <th className="px-4 py-3 font-semibold">Employee</th>}
            <th className="px-4 py-3 font-semibold">Leave type</th>
            <th className="px-4 py-3 font-semibold">Dates</th>
            <th className="px-4 py-3 font-semibold">Days</th>
            <th className="px-4 py-3 font-semibold">Status</th>
            <th className="px-4 py-3 font-semibold">Submitted</th>
            {showDecision && <th className="px-4 py-3 font-semibold">Decision</th>}
            <th className="px-4 py-3 text-right font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody className={`divide-y divide-slate-100 ${loading && rows.length ? 'opacity-60' : ''}`}>
          {loading && rows.length === 0 && (
            <tr>
              <td colSpan={columns} className="px-4 py-12 text-center text-slate-500">
                <Loader2 className="mr-2 inline animate-spin" size={18} /> Loading applications...
              </td>
            </tr>
          )}
          {error && (
            <tr>
              <td colSpan={columns} className="px-4 py-12 text-center">
                <p className="text-red-600">{error}</p>
                <Button variant="secondary" className="mt-3" onClick={onRetry}>
                  Try again
                </Button>
              </td>
            </tr>
          )}
          {!loading && !error && rows.length === 0 && (
            <tr>
              <td colSpan={columns}>
                <EmptyState icon={FileText} title="Nothing here yet" message={emptyMessage} />
              </td>
            </tr>
          )}
          {!error &&
            rows.map((application) => (
              <tr key={application.id} className="hover:bg-slate-50">
                {showEmployee && (
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{application.employee.full_name}</p>
                    <p className="text-xs text-slate-500">
                      {application.employee.employee_code} · {application.employee.department}
                    </p>
                  </td>
                )}
                <td className="px-4 py-3 text-slate-700">{application.leave_type.name}</td>
                <td className="px-4 py-3 text-slate-700">{dateRange(application)}</td>
                <td className="px-4 py-3 text-slate-700">{formatDays(application.total_days)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={application.status} />
                </td>
                <td className="px-4 py-3 text-slate-500">{formatDateTime(application.created_at)}</td>
                {showDecision && (
                  <td className="px-4 py-3 text-slate-700">
                    {application.reviewed_by ? (
                      <>
                        <p>{application.reviewed_by}</p>
                        <p className="text-xs text-slate-500">{formatDateTime(application.reviewed_at)}</p>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                )}
                <td className="px-4 py-3 text-right">
                  <Link to={detailPath(application)}>
                    <Button variant="secondary">{actionLabel}</Button>
                  </Link>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  )
}