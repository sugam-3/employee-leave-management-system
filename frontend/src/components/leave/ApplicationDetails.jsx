import { Download } from 'lucide-react'
import { formatDate, formatDateTime, formatDays } from '../../utils/formatters'
import Button from '../common/Button'
import DetailList from '../common/DetailList'

// The facts of a leave application: who, when, how many days, why, the document and the decision.
// It shows rows only, so put it inside a Panel with padded={false}.
export default function ApplicationDetails({ application, onDownload, downloading }) {
  const items = [
    {
      label: 'Employee',
      value: (
        <>
          {application.employee.full_name}
          <span className="block text-xs text-fg-2">
            {application.employee.employee_code} · {application.employee.department}
          </span>
        </>
      ),
    },
    { label: 'Start date', value: formatDate(application.start_date) },
    { label: 'End date', value: formatDate(application.end_date) },
    { label: 'Working days', value: formatDays(application.total_days) },
    { label: 'Pay', value: application.leave_type.is_paid ? 'Paid leave' : 'Unpaid leave' },
    {
      label: 'Supporting document',
      value: application.has_attachment ? (
        <Button variant="secondary" size="sm" onClick={onDownload} loading={downloading}>
          <Download size={14} aria-hidden="true" /> Download
        </Button>
      ) : (
        'None'
      ),
    },
    { label: 'Reason', value: <span className="whitespace-pre-wrap">{application.reason}</span> },
  ]

  if (application.reviewed_by) {
    items.push({
      label: 'Reviewed',
      value: (
        <>
          {application.reviewed_by} · {formatDateTime(application.reviewed_at)}
          {application.reviewer_comment && (
            <span className="mt-1 block whitespace-pre-wrap text-fg-2">“{application.reviewer_comment}”</span>
          )}
        </>
      ),
    })
  }

  return <DetailList items={items} />
}