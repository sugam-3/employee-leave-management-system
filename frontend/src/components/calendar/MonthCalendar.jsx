import { useMemo } from 'react'
import { buildMonthGrid, dayInfo, TODAY_ISO } from '../../utils/calendar'
import { colorFor } from '../../utils/calendarColors'
import { formatDateWithWeekday } from '../../utils/formatters'

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MAX_CHIPS = 3
const CELL = 'min-h-[96px] border-b border-r border-line p-1.5'

// What a screen reader says for a day: the date, plus anything happening on it.
function dayLabel(iso, holiday, events) {
  const parts = [formatDateWithWeekday(iso)]
  if (holiday) parts.push(`holiday: ${holiday.name}`)
  if (events.length) parts.push(`${events.length} on leave`)
  return parts.join(', ')
}

export default function MonthCalendar({ year, month, data, loading, showEmployee, onSelectDay }) {
  const cells = useMemo(() => buildMonthGrid(year, month), [year, month])

  return (
    <div className="overflow-x-auto">
      <div className={`min-w-[680px] ${loading ? 'opacity-60' : ''}`}>
        <div className="grid grid-cols-7 border-b border-line bg-surface-subtle text-xs font-medium text-fg-2">
          {WEEKDAY_LABELS.map((label) => (
            <div key={label} className="px-2 py-2">
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 border-l border-t border-line">
          {cells.map((iso, index) => {
            if (!iso) return <div key={`empty-${index}`} className={`${CELL} bg-surface-subtle`} />

            const { weekend, holiday, events } = dayInfo(data, iso)
            const shown = events.slice(0, MAX_CHIPS)
            return (
              <button
                key={iso}
                type="button"
                aria-label={dayLabel(iso, holiday, events)}
                onClick={() => onSelectDay(iso)}
                className={`${CELL} text-left align-top transition-colors hover:bg-surface-2 focus-visible:outline-offset-[-2px] ${
                  weekend ? 'bg-surface-subtle' : 'bg-card'
                }`}
              >
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                    iso === TODAY_ISO ? 'bg-accent text-on-accent' : 'text-fg-2'
                  }`}
                >
                  {Number(iso.slice(8))}
                </span>

                {holiday && (
                  <p className="mt-1 truncate rounded bg-danger-bg px-1 text-[11px] font-medium text-danger-fg">
                    {holiday.name}
                  </p>
                )}

                {shown.map((event) => (
                  <p
                    key={event.id}
                    className={`mt-1 truncate rounded border px-1 text-[11px] ${colorFor(event.leave_type.id).chip} ${
                      event.status === 'PENDING' ? 'border-dashed opacity-70' : ''
                    }`}
                  >
                    {showEmployee ? event.employee.full_name : event.leave_type.name}
                  </p>
                ))}
                {events.length > MAX_CHIPS && (
                  <p className="mt-1 text-[11px] text-fg-2">+{events.length - MAX_CHIPS} more</p>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}