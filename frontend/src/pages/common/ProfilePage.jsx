import { useAuth } from '../../context/AuthContext'
import { formatDate } from '../../utils/formatters'
import { ROLE_LABELS } from '../../utils/roles'

export default function ProfilePage() {
  const { user } = useAuth()
  const employee = user.employee

  const rows = [
    ['Full name', employee?.full_name],
    ['Employee code', employee?.employee_code],
    ['Email', user.email],
    ['Role', ROLE_LABELS[user.role]],
    ['Department', employee?.department?.name],
    ['Job title', employee?.job_title],
    ['Reporting manager', employee?.manager?.full_name],
    ['Phone', employee?.phone],
    ['Hire date', employee ? formatDate(employee.hire_date) : null],
  ]

  return (
    <div className="max-w-3xl rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Your profile</h2>
      <p className="mb-6 mt-1 text-sm text-slate-500">
        These details are managed by HR. Contact HR if something is wrong.
      </p>
      <dl className="grid gap-4 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="rounded-xl bg-slate-50 p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
            <dd className="mt-1 font-medium text-slate-900">{value || '—'}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}