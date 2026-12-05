import { Link } from 'react-router-dom'

const TONES = {
  blue: 'bg-blue-50 text-blue-600',
  green: 'bg-green-50 text-green-600',
  amber: 'bg-amber-50 text-amber-600',
  red: 'bg-red-50 text-red-600',
  slate: 'bg-slate-100 text-slate-600',
}

export default function StatCard({ icon: Icon, label, value, hint, tone = 'blue', to }) {
  const card = (
    <div className="flex h-full items-start gap-4 rounded-2xl bg-white p-5 shadow-sm">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${TONES[tone]}`}>
        <Icon size={22} />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p className="mt-0.5 text-2xl font-bold text-slate-900">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      </div>
    </div>
  )
  if (!to) return card
  return (
    <Link to={to} className="block transition hover:-translate-y-0.5 hover:shadow-md">
      {card}
    </Link>
  )
}