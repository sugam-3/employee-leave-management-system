import { useMemo } from 'react'
import { buildMonthGrid, dayInfo, TODAY_ISO } from '../../utils/calendar'
import { colorFor } from '../../utils/calendarColors'

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MAX_CHIPS = 3
const CELL = 'min-h-[96px] border-b border-r border-slate-100 p-1.5'

export default function MonthCalendar({ year, month, data, loading, showEmployee, onSelectDay }) {
  const cells = useMemo(() => buildMonthGrid(year, month), [year, month])

  return (
    <div className="overflow-x-auto">
      <div className={`min-w-[680px] ${loading ? 'opacity-60' : ''}`}>
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
          {WEEKDAY_LABELS.map((label) => (
            <div key={label} className="px-2 py-2">
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 border-l border-t border-slate-100">
          {cells.map((iso, index) => {
            if (!iso) return <div key={`empty-${index}`} className={`${CELL} bg-slate-50/60`} />

            const { weekend, holiday, events } = dayInfo(data, iso)
            const shown = events.slice(0, MAX_CHIPS)
            return (
              <button
                key={iso}
                type="button"
                onClick={() => onSelectDay(iso)}
                className={`${CELL} text-left align-top transition hover:bg-blue-50/40 ${weekend ? 'bg-slate-50' : 'bg-white'}`}
              >
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                    iso === TODAY_ISO ? 'bg-primary text-white' : 'text-slate-600'
                  }`}
                >
                  {Number(iso.slice(8))}
                </span>

                {holiday && (
                  <p className="mt-1 truncate rounded bg-red-50 px-1 text-[11px] font-medium text-red-700">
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
                  <p className="mt-1 text-[11px] text-slate-500">+{events.length - MAX_CHIPS} more</p>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}