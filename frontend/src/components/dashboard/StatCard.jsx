import { Link } from 'react-router-dom'

const DOT = {
  blue: 'bg-primary',
  green: 'bg-green-500',
  amber: 'bg-amber-500',
  red: 'bg-red-500',
  slate: 'bg-slate-400',
}

export default function StatCard({ label, value, hint, tone = 'blue', to }) {
  const content = (
    <div
      className={`h-full rounded-xl border border-slate-200 bg-white px-4 py-4 ${
        to ? 'transition-colors group-hover:border-slate-400' : ''
      }`}
    >
      <p className="flex items-center gap-2 text-[13px] text-slate-600">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT[tone]}`} aria-hidden="true" />
        {label}
      </p>
      <p className="mt-2 font-display text-[1.75rem] font-semibold leading-none tracking-tight text-slate-900 tabular-nums">
        {value}
      </p>
      {hint && <p className="mt-2 text-xs text-slate-500">{hint}</p>}
    </div>
  )

  if (!to) return content
  return (
    <Link to={to} className="group block rounded-xl">
      {content}
    </Link>
  )
}