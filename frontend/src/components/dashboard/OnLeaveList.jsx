import { formatDate } from '../../utils/formatters'
import { initialsOf } from '../../utils/names'
import Panel from '../common/Panel'

export default function OnLeaveList({ items, count, title = 'On leave today' }) {
  return (
    <Panel title={title}>
      {items.length === 0 ? (
        <p className="text-sm text-fg-2">Nobody is on approved leave today.</p>
      ) : (
        <ul className="-my-1 divide-y divide-line">
          {items.map((item) => (
            <li key={`${item.employee}-${item.start_date}`} className="flex items-center gap-3 py-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-xs font-medium text-fg-2"
              >
                {initialsOf(item.employee)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-fg">{item.employee}</p>
                <p className="text-xs text-fg-2">
                  {item.leave_type} · {item.department} · until {formatDate(item.end_date)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {count > items.length && <p className="mt-2 text-xs text-fg-2">and {count - items.length} more</p>}
    </Panel>
  )
}