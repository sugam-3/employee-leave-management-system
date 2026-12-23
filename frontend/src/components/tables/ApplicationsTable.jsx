import { FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDate, formatDateTime, formatDays } from '../../utils/formatters'
import { buttonClass } from '../common/buttonStyles'
import EmptyState from '../common/EmptyState'
import { ErrorBlock, LoadingBlock } from '../common/QueryStates'
import StatusBadge from '../common/StatusBadge'
import { ResponsiveTable, TableCell, TableRow, TableStateRow } from './ResponsiveTable'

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
  const columns = [
    ...(showEmployee ? [{ label: 'Employee' }] : []),
    { label: 'Leave type' },
    { label: 'Dates' },
    { label: 'Days' },
    { label: 'Status' },
    { label: 'Submitted' },
    ...(showDecision ? [{ label: 'Decision' }] : []),
    { label: 'Actions', align: 'right' },
  ]

  return (
    <ResponsiveTable columns={columns} busy={loading && rows.length > 0}>
      {loading && rows.length === 0 && (
        <TableStateRow colSpan={columns.length}>
          <LoadingBlock label="Loading applications..." className="py-12" />
        </TableStateRow>
      )}
      {error && (
        <TableStateRow colSpan={columns.length}>
          <ErrorBlock message={error} onRetry={onRetry} />
        </TableStateRow>
      )}
      {!loading && !error && rows.length === 0 && (
        <TableStateRow colSpan={columns.length}>
          <EmptyState icon={FileText} title="Nothing here yet" message={emptyMessage} />
        </TableStateRow>
      )}
      {!error &&
        rows.map((application) => (
          <TableRow key={application.id}>
            {showEmployee && (
              <TableCell label="Employee" wide>
                <p className="font-medium">{application.employee.full_name}</p>
                <p className="text-xs text-fg-2">
                  {application.employee.employee_code} · {application.employee.department}
                </p>
              </TableCell>
            )}
            <TableCell label="Leave type">{application.leave_type.name}</TableCell>
            <TableCell label="Dates">{dateRange(application)}</TableCell>
            <TableCell label="Days">{formatDays(application.total_days)}</TableCell>
            <TableCell label="Status">
              <StatusBadge status={application.status} />
            </TableCell>
            <TableCell label="Submitted" className="text-fg-2">
              {formatDateTime(application.created_at)}
            </TableCell>
            {showDecision && (
              <TableCell label="Decision">
                {application.reviewed_by ? (
                  <>
                    <p>{application.reviewed_by}</p>
                    <p className="text-xs text-fg-2">{formatDateTime(application.reviewed_at)}</p>
                  </>
                ) : (
                  '—'
                )}
              </TableCell>
            )}
            <TableCell wide align="right">
              <Link
                to={detailPath(application)}
                className={buttonClass({ variant: 'secondary', size: 'sm', className: 'w-full md:w-auto' })}
              >
                {actionLabel}
              </Link>
            </TableCell>
          </TableRow>
        ))}
    </ResponsiveTable>
  )
}