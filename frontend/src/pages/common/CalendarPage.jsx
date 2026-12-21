import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import MonthCalendar from '../../components/calendar/MonthCalendar'
import Button from '../../components/common/Button'
import Modal from '../../components/common/Modal'
import PageToolbar from '../../components/common/PageToolbar'
import Panel from '../../components/common/Panel'
import { ErrorBlock } from '../../components/common/QueryStates'
import StatusBadge from '../../components/common/StatusBadge'
import { FilterSelect } from '../../components/forms/FilterControls'
import useApiQuery from '../../hooks/useApiQuery'
import { getMyCalendar, getOrganizationCalendar, getTeamCalendar } from '../../services/calendarService'
import { listDepartments } from '../../services/departmentService'
import { listLeaveTypes } from '../../services/leaveService'
import { CURRENT_VIEW, dayInfo, MONTH_NAMES, monthLabel, shiftMonth } from '../../utils/calendar'
import { colorFor } from '../../utils/calendarColors'
import { formatDateRange, formatDateWithWeekday, formatDays } from '../../utils/formatters'

const BASE_YEARS = Array.from({ length: 5 }, (_, index) => CURRENT_VIEW.year - 2 + index)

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
      {weekend && <p className="rounded-lg bg-surface-2 p-3 text-sm text-fg-2">A weekly day off.</p>}
      {holiday && (
        <div className="rounded-lg border border-danger-line bg-danger-bg p-3 text-sm text-danger-fg">
          <p className="font-semibold">{holiday.name}</p>
          {holiday.description && <p className="mt-0.5">{holiday.description}</p>}
        </div>
      )}
      {events.map((event) => (
        <div key={event.id} className="flex items-start justify-between gap-3 rounded-lg border border-line p-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-medium text-fg">
              <span className={`h-2.5 w-2.5 rounded-full ${colorFor(event.leave_type.id).dot}`} />
              {showEmployee ? event.employee.full_name : event.leave_type.name}
            </p>
            <p className="mt-0.5 text-xs text-fg-2">
              {showEmployee && `${event.leave_type.name} · `}
              {formatDateRange(event.start_date, event.end_date)} · {formatDays(event.total_days)} working day(s)
            </p>
          </div>
          <StatusBadge status={event.status} />
        </div>
      ))}
      {nothing && <p className="text-sm text-fg-2">Nothing scheduled on this day.</p>}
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
    <div>
      <PageToolbar description={config.description} />

      <Panel padded={false} className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setView(shiftMonth(view.year, view.month, -1))}
              aria-label="Previous month"
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setView(shiftMonth(view.year, view.month, 1))}
              aria-label="Next month"
            >
              <ChevronRight size={16} aria-hidden="true" />
            </Button>
            <h2 className="mx-2 min-w-40 text-lg font-semibold text-fg">{monthLabel(view.year, view.month)}</h2>
            <FilterSelect
              label="Month"
              value={view.month}
              onChange={(value) => setView({ ...view, month: Number(value) })}
            >
              {MONTH_NAMES.map((name, index) => (
                <option key={name} value={index + 1}>
                  {name}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect label="Year" value={view.year} onChange={(value) => setView({ ...view, year: Number(value) })}>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </FilterSelect>
            <Button variant="ghost" size="sm" onClick={() => setView(CURRENT_VIEW)}>
              Today
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              label="Filter by leave type"
              value={filters.leave_type}
              onChange={(value) => setFilters({ ...filters, leave_type: value })}
            >
              <option value="">All leave types</option>
              {leaveTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </FilterSelect>
            {mode === 'organization' && (
              <FilterSelect
                label="Filter by department"
                value={filters.department}
                onChange={(value) => setFilters({ ...filters, department: value })}
              >
                <option value="">All departments</option>
                {(departmentData?.results ?? []).map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </FilterSelect>
            )}
          </div>
        </div>

        {error ? (
          <ErrorBlock message={error} onRetry={reload} className="p-10" />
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

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-4 py-3 text-xs text-fg-2">
          {leaveTypes.map((type) => (
            <span key={type.id} className="flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${colorFor(type.id).dot}`} /> {type.name}
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-danger-line bg-danger-bg" /> Holiday
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-line bg-surface-subtle" /> Weekly day off
          </span>
          {mode === 'my' && <span>Dashed = waiting for a decision</span>}
        </div>
      </Panel>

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