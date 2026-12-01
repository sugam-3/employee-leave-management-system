import { useAuth } from '../../context/AuthContext'
import { ROLE_LABELS } from '../../utils/roles'

export default function WelcomeCard({ subtitle }) {
  const { user } = useAuth()
  const employee = user.employee
  const name = employee?.full_name || user.email

  const facts = [
    ['Role', ROLE_LABELS[user.role]],
    ['Employee code', employee?.employee_code],
    ['Department', employee?.department?.name],
    ['Job title', employee?.job_title],
  ].filter(([, value]) => value)

  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="text-2xl font-bold text-slate-900">Welcome, {name}</h2>
      <p className="mt-1 text-slate-500">{subtitle}</p>

      <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label} className="rounded-xl bg-slate-50 p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
            <dd className="mt-1 font-semibold text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-6 text-sm text-slate-500">
        Leave balances, requests and statistics will appear here as those features are added.
      </p>
    </div>
  )
}