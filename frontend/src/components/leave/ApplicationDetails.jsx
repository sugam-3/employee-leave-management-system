import { Download } from 'lucide-react'
import { formatDate, formatDateTime, formatDays } from '../../utils/formatters'
import Button from '../common/Button'

function Detail({ label, children }) {
  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 font-medium text-slate-900">{children}</dd>
    </div>
  )
}

// The facts of a leave application: who, when, how many days, why, the document and the decision.
export default function ApplicationDetails({ application, onDownload, downloading }) {
  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Employee">
          {application.employee.full_name}
          <span className="block text-xs font-normal text-slate-500">
            {application.employee.employee_code} · {application.employee.department}
          </span>
        </Detail>
        <Detail label="Start date">{formatDate(application.start_date)}</Detail>
        <Detail label="End date">{formatDate(application.end_date)}</Detail>
        <Detail label="Working days">{formatDays(application.total_days)}</Detail>
        <Detail label="Pay">{application.leave_type.is_paid ? 'Paid leave' : 'Unpaid leave'}</Detail>
        <Detail label="Supporting document">
          {application.has_attachment ? (
            <Button variant="secondary" onClick={onDownload} loading={downloading}>
              <Download size={14} /> Download
            </Button>
          ) : (
            'None'
          )}
        </Detail>
      </dl>

      <div className="mt-4 rounded-xl bg-slate-50 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Reason</p>
        <p className="mt-1 whitespace-pre-wrap text-slate-900">{application.reason}</p>
      </div>

      {application.reviewed_by && (
        <div className="mt-4 rounded-xl bg-slate-50 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Reviewed</p>
          <p className="mt-1 text-slate-900">
            {application.reviewed_by} · {formatDateTime(application.reviewed_at)}
          </p>
          {application.reviewer_comment && (
            <p className="mt-1 whitespace-pre-wrap text-slate-600">“{application.reviewer_comment}”</p>
          )}
        </div>
      )}
    </>
  )
}