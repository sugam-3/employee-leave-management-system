import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import MonthCalendar from '../../components/calendar/MonthCalendar'
import Button from '../../components/common/Button'
import Modal from '../../components/common/Modal'
import StatusBadge from '../../components/common/StatusBadge'
import useApiQuery from '../../hooks/useApiQuery'
import { getMyCalendar, getOrganizationCalendar, getTeamCalendar } from '../../services/calendarService'
import { listDepartments } from '../../services/departmentService'
import { listLeaveTypes } from '../../services/leaveService'
import { CURRENT_VIEW, dayInfo, MONTH_NAMES, monthLabel, shiftMonth } from '../../utils/calendar'
import { colorFor } from '../../utils/calendarColors'
import { formatDateRange, formatDateWithWeekday, formatDays } from '../../utils/formatters'

const BASE_YEARS = Array.from({ length: 5 }, (_, index) => CURRENT_VIEW.year - 2 + index)
const selectClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30'

const MODES = {
  my: { description: 'Your approved leave (solid) and requests still waiting for a decision (dashed).', showEmployee: false },
  team: { description: 'Approved leave of your team, including your own.', showEmployee: true },
  organization: { description: 'Approved leave of everyone in the organization.', showEmployee: true },
}

async function fetchCalendar({ mode, ...params }) {
  if (mode === 'team') return getTeamCalendar(params)
  if (mode === 'organization') return getOrganizationCalendar(params)
  return getMyCalendar(params)
}

// Only HR may list departments
async function fetchDepartments({ enabled }) {
  return enabled ? listDepartments({ page_size: 100, ordering: 'name' }) : null
}

function DayDetails({ data, iso, showEmployee }) {
  const { weekend, holiday, events } = dayInfo(data, iso)
  const nothing = !weekend && !holiday && events.length === 0

  return (
    <div className="space-y-3">
      {weekend && <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">A weekly day off.</p>}
      {holiday && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          <p className="font-semibold">{holiday.name}</p>
          {holiday.description && <p className="mt-0.5">{holiday.description}</p>}
        </div>
      )}
      {events.map((event) => (
        <div key={event.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-medium text-slate-900">
              <span className={`h-2.5 w-2.5 rounded-full ${colorFor(event.leave_type.id).dot}`} />
              {showEmployee ? event.employee.full_name : event.leave_type.name}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {showEmployee && `${event.leave_type.name} · `}
              {formatDateRange(event.start_date, event.end_date)} · {formatDays(event.total_days)} working day(s)
            </p>
          </div>
          <StatusBadge status={event.status} />
        </div>
      ))}
      {nothing && <p className="text-sm text-slate-500">Nothing scheduled on this day.</p>}
    </div>
  )
}

export default function CalendarPage({ mode }) {
  const config = MODES[mode]
  const [view, setView] = useState(CURRENT_VIEW)
  const [filters, setFilters] = useState({ leave_type: '', department: '' })
  const [selectedDay, setSelectedDay] = useState(null)

  const { data: typeData } = useApiQuery(listLeaveTypes, { page_size: 100, ordering: 'name' })
  const { data: departmentData } = useApiQuery(fetchDepartments, { enabled: mode === 'organization' })
  const { data, loading, error, reload } = useApiQuery(fetchCalendar, {
    mode,
    year: view.year,
    month: view.month,
    leave_type: filters.leave_type,
    department: filters.department,
  })

  const leaveTypes = typeData?.results ?? []
  const years = [...new Set([...BASE_YEARS, view.year])].sort((a, b) => a - b)

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">{config.description}</p>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => setView(shiftMonth(view.year, view.month, -1))} aria-label="Previous month">
              <ChevronLeft size={16} />
            </Button>
            <Button variant="secondary" onClick={() => setView(shiftMonth(view.year, view.month, 1))} aria-label="Next month">
              <ChevronRight size={16} />
            </Button>
            <h2 className="mx-2 min-w-40 text-lg font-semibold text-slate-900">{monthLabel(view.year, view.month)}</h2>
            <select
              value={view.month}
              onChange={(event) => setView({ ...view, month: Number(event.target.value) })}
              className={selectClass}
              aria-label="Month"
            >
              {MONTH_NAMES.map((name, index) => (
                <option key={name} value={index + 1}>
                  {name}
                </option>
              ))}
            </select>
            <select
              value={view.year}
              onChange={(event) => setView({ ...view, year: Number(event.target.value) })}
              className={selectClass}
              aria-label="Year"
            >
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
            <Button variant="secondary" onClick={() => setView(CURRENT_VIEW)}>
              Today
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filters.leave_type}
              onChange={(event) => setFilters({ ...filters, leave_type: event.target.value })}
              className={selectClass}
              aria-label="Filter by leave type"
            >
              <option value="">All leave types</option>
              {leaveTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
            {mode === 'organization' && (
              <select
                value={filters.department}
                onChange={(event) => setFilters({ ...filters, department: event.target.value })}
                className={selectClass}
                aria-label="Filter by department"
              >
                <option value="">All departments</option>
                {(departmentData?.results ?? []).map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {error ? (
          <div className="p-10 text-center">
            <p className="text-red-600">{error}</p>
            <Button variant="secondary" className="mt-3" onClick={reload}>
              Try again
            </Button>
          </div>
        ) : (
          <MonthCalendar
            year={view.year}
            month={view.month}
            data={data}
            loading={loading}
            showEmployee={config.showEmployee}
            onSelectDay={setSelectedDay}
          />
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          {leaveTypes.map((type) => (
            <span key={type.id} className="flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${colorFor(type.id).dot}`} /> {type.name}
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-red-200" /> Holiday
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-slate-300 bg-slate-100" /> Weekly day off
          </span>
          {mode === 'my' && <span>Dashed = waiting for a decision</span>}
        </div>
      </div>

      <Modal
        open={Boolean(selectedDay)}
        title={selectedDay ? formatDateWithWeekday(selectedDay) : ''}
        onClose={() => setSelectedDay(null)}
      >
        {selectedDay && <DayDetails data={data} iso={selectedDay} showEmployee={config.showEmployee} />}
      </Modal>
    </div>
  )
}