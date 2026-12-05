import { Plane } from 'lucide-react'
import { formatDate } from '../../utils/formatters'

export default function OnLeaveList({ items, count, title = 'On leave today' }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <h3 className="font-semibold text-slate-900">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">Nobody is on approved leave today.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100">
          {items.map((item) => (
            <li key={`${item.employee}-${item.start_date}`} className="flex items-center gap-3 py-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                <Plane size={16} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">{item.employee}</p>
                <p className="text-xs text-slate-500">
                  {item.leave_type} · {item.department} · until {formatDate(item.end_date)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {count > items.length && (
        <p className="mt-2 text-xs text-slate-500">and {count - items.length} more</p>
      )}
    </section>
  )
}