import { FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDate, formatDateTime, formatDays } from '../../utils/formatters'
import { buttonClass } from '../common/buttonStyles'
import EmptyState from '../common/EmptyState'
import { ErrorBlock, LoadingBlock } from '../common/QueryStates'
import StatusBadge from '../common/StatusBadge'

// On phones every row becomes a small card whose cells show their column name (from data-label);
// from tablet width up it is an ordinary table.
const ROW = 'grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-4 md:table-row md:p-0 md:hover:bg-surface-subtle'
const CELL =
  'block min-w-0 before:mb-0.5 before:block before:text-xs before:text-fg-2 before:content-[attr(data-label)] md:table-cell md:px-4 md:py-3 md:align-middle md:before:hidden'
const HEAD = 'px-4 py-2.5 text-left font-medium'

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
    <div className="md:overflow-x-auto">
      <table role="table" className="block w-full text-left text-sm md:table md:min-w-[760px]">
        <thead role="rowgroup" className="hidden bg-surface-subtle text-[13px] text-fg-2 md:table-header-group">
          <tr role="row">
            {showEmployee && <th className={HEAD}>Employee</th>}
            <th className={HEAD}>Leave type</th>
            <th className={HEAD}>Dates</th>
            <th className={HEAD}>Days</th>
            <th className={HEAD}>Status</th>
            <th className={HEAD}>Submitted</th>
            {showDecision && <th className={HEAD}>Decision</th>}
            <th className={`${HEAD} text-right`}>Actions</th>
          </tr>
        </thead>
        <tbody
          role="rowgroup"
          className={`block divide-y divide-line md:table-row-group ${loading && rows.length ? 'opacity-60' : ''}`}
        >
          {loading && rows.length === 0 && (
            <tr role="row" className="block md:table-row">
              <td role="cell" colSpan={columns} className="block md:table-cell">
                <LoadingBlock label="Loading applications..." className="py-12" />
              </td>
            </tr>
          )}
          {error && (
            <tr role="row" className="block md:table-row">
              <td role="cell" colSpan={columns} className="block md:table-cell">
                <ErrorBlock message={error} onRetry={onRetry} />
              </td>
            </tr>
          )}
          {!loading && !error && rows.length === 0 && (
            <tr role="row" className="block md:table-row">
              <td role="cell" colSpan={columns} className="block md:table-cell">
                <EmptyState icon={FileText} title="Nothing here yet" message={emptyMessage} />
              </td>
            </tr>
          )}
          {!error &&
            rows.map((application) => (
              <tr key={application.id} role="row" className={ROW}>
                {showEmployee && (
                  <td role="cell" data-label="Employee" className={`${CELL} col-span-2`}>
                    <p className="font-medium text-fg">{application.employee.full_name}</p>
                    <p className="text-xs text-fg-2">
                      {application.employee.employee_code} · {application.employee.department}
                    </p>
                  </td>
                )}
                <td role="cell" data-label="Leave type" className={`${CELL} text-fg`}>
                  {application.leave_type.name}
                </td>
                <td role="cell" data-label="Dates" className={`${CELL} text-fg`}>
                  {dateRange(application)}
                </td>
                <td role="cell" data-label="Days" className={`${CELL} text-fg`}>
                  {formatDays(application.total_days)}
                </td>
                <td role="cell" data-label="Status" className={CELL}>
                  <StatusBadge status={application.status} />
                </td>
                <td role="cell" data-label="Submitted" className={`${CELL} text-fg-2`}>
                  {formatDateTime(application.created_at)}
                </td>
                {showDecision && (
                  <td role="cell" data-label="Decision" className={`${CELL} text-fg`}>
                    {application.reviewed_by ? (
                      <>
                        <p>{application.reviewed_by}</p>
                        <p className="text-xs text-fg-2">{formatDateTime(application.reviewed_at)}</p>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                )}
                <td role="cell" className={`${CELL} col-span-2 md:text-right`}>
                  <Link
                    to={detailPath(application)}
                    className={buttonClass({ variant: 'secondary', size: 'sm', className: 'w-full md:w-auto' })}
                  >
                    {actionLabel}
                  </Link>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  )
}