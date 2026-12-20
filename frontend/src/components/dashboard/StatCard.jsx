import { Link } from 'react-router-dom'

const DOT = {
  blue: 'bg-fg-3',
  slate: 'bg-fg-3',
  green: 'bg-success-dot',
  amber: 'bg-warning-dot',
  red: 'bg-danger-dot',
}

export default function StatCard({ label, value, hint, tone = 'blue', to }) {
  const content = (
    <div
      className={`h-full rounded-xl border border-line bg-card px-4 py-4 ${
        to ? 'transition-colors group-hover:border-line-input' : ''
      }`}
    >
      <p className="flex items-center gap-2 text-[13px] text-fg-2">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT[tone] || DOT.slate}`} aria-hidden="true" />
        {label}
      </p>
      <p className="mt-2 text-[1.75rem] font-semibold leading-none tracking-tight text-fg tabular-nums">{value}</p>
      {hint && <p className="mt-2 text-xs text-fg-2">{hint}</p>}
    </div>
  )

  if (!to) return content
  return (
    <Link to={to} className="group block rounded-xl">
      {content}
    </Link>
  )
}