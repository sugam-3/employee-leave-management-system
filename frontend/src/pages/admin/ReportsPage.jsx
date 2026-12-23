import { useState } from 'react'
import { Download } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import Notice from '../../components/common/Notice'
import Panel from '../../components/common/Panel'
import OnLeaveList from '../../components/dashboard/OnLeaveList'
import StatCard from '../../components/dashboard/StatCard'
import { controlClass } from '../../components/forms/controlStyles'
import ChartCard from '../../components/reports/ChartCard'
import DepartmentChart from '../../components/reports/DepartmentChart'
import LeaveTypeChart from '../../components/reports/LeaveTypeChart'
import MonthlyChart from '../../components/reports/MonthlyChart'
import YearlyChart from '../../components/reports/YearlyChart'
import useApiQuery from '../../hooks/useApiQuery'
import { listDepartments } from '../../services/departmentService'
import { listLeaveTypes } from '../../services/leaveService'
import {
  downloadReportCsv,
  getDepartmentReport,
  getLeaveTypeReport,
  getMonthlyReport,
  getOverview,
} from '../../services/reportService'
import { CURRENT_VIEW } from '../../utils/calendar'
import { formatDays } from '../../utils/formatters'

const YEAR = CURRENT_VIEW.year
const THIS_YEAR = { start_date: `${YEAR}-01-01`, end_date: `${YEAR}-12-31` }
const LAST_YEAR = { start_date: `${YEAR - 1}-01-01`, end_date: `${YEAR - 1}-12-31` }
const DEFAULT_FILTERS = { ...THIS_YEAR, department: '', leave_type: '', status: '' }

const STATUS_LABELS = { '': 'approved', PENDING: 'pending', REJECTED: 'rejected', CANCELLED: 'cancelled' }
const INPUT = `${controlClass} w-full`

function Field({ label, children }) {
  return (
    <label className="block text-[13px] font-medium text-fg-2">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  )
}

export default function ReportsPage() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [downloading, setDownloading] = useState(false)

  const { data: departmentData } = useApiQuery(listDepartments, { page_size: 100, ordering: 'name' })
  const { data: typeData } = useApiQuery(listLeaveTypes, { page_size: 100, ordering: 'name' })

  // One set of filters drives all four reports
  const overview = useApiQuery(getOverview, filters)
  const monthly = useApiQuery(getMonthlyReport, filters)
  const departments = useApiQuery(getDepartmentReport, filters)
  const types = useApiQuery(getLeaveTypeReport, filters)

  const filterError = [overview, monthly, departments, types].map((query) => query.error).find(Boolean)
  const totals = overview.data?.totals
  const statusLabel = STATUS_LABELS[filters.status]
  const chartSubtitle = `Showing ${statusLabel} leave`

  const update = (name, value) => setFilters((current) => ({ ...current, [name]: value }))

  const handleDownload = async () => {
    setDownloading(true)
    try {
      await downloadReportCsv(filters)
    } catch {
      toast.error('Could not download the report. Check the filters and try again.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-6">
      <Panel>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Start date">
            <input
              type="date"
              value={filters.start_date}
              onChange={(event) => update('start_date', event.target.value)}
              className={INPUT}
            />
          </Field>
          <Field label="End date">
            <input
              type="date"
              value={filters.end_date}
              min={filters.start_date || undefined}
              onChange={(event) => update('end_date', event.target.value)}
              className={INPUT}
            />
          </Field>
          <Field label="Department">
            <select value={filters.department} onChange={(event) => update('department', event.target.value)} className={INPUT}>
              <option value="">All departments</option>
              {(departmentData?.results ?? []).map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Leave type">
            <select value={filters.leave_type} onChange={(event) => update('leave_type', event.target.value)} className={INPUT}>
              <option value="">All leave types</option>
              {(typeData?.results ?? []).map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Application status">
            <select value={filters.status} onChange={(event) => update('status', event.target.value)} className={INPUT}>
              <option value="">Approved (default)</option>
              <option value="PENDING">Pending</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </Field>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setFilters((current) => ({ ...current, ...THIS_YEAR }))}>
            This year
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setFilters((current) => ({ ...current, ...LAST_YEAR }))}>
            Last year
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setFilters(DEFAULT_FILTERS)}>
            Reset filters
          </Button>
          <Button onClick={handleDownload} loading={downloading} className="sm:ml-auto">
            <Download size={16} aria-hidden="true" /> Download CSV
          </Button>
        </div>
      </Panel>

      {filterError && <Notice tone="danger">{filterError}</Notice>}

      <section>
        <h2 className="mb-3 text-[15px] font-semibold text-fg">Summary</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total employees" value={totals?.employees ?? '—'} hint="active accounts" />
          <StatCard label="Total departments" value={totals?.departments ?? '—'} hint="active" tone="slate" />
          <StatCard label="Applications in period" value={totals?.applications ?? '—'} hint="every status" tone="slate" />
          <StatCard label="Pending" value={totals?.pending ?? '—'} tone="amber" />
          <StatCard label="Approved" value={totals?.approved ?? '—'} tone="green" />
          <StatCard label="Rejected" value={totals?.rejected ?? '—'} tone="red" />
          <StatCard
            label="Approved leave days"
            value={totals ? formatDays(totals.approved_days) : '—'}
            hint="in the period"
          />
          <StatCard label="Employees on leave" value={totals?.on_leave_today ?? '—'} hint="today" tone="slate" />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          className="lg:col-span-2"
          title="Leave days per month"
          subtitle={chartSubtitle}
          loading={!monthly.data && monthly.loading}
          error={monthly.error}
          empty={monthly.data && monthly.data.months.every((month) => Number(month.days) === 0)}
        >
          {monthly.data && <MonthlyChart months={monthly.data.months} />}
        </ChartCard>

        <ChartCard
          title="Leave days by department"
          subtitle={chartSubtitle}
          loading={!departments.data && departments.loading}
          error={departments.error}
          empty={departments.data && departments.data.departments.every((item) => Number(item.days) === 0)}
        >
          {departments.data && <DepartmentChart departments={departments.data.departments} />}
        </ChartCard>

        <ChartCard
          title="Leave type distribution"
          subtitle={chartSubtitle}
          loading={!types.data && types.loading}
          error={types.error}
          empty={types.data && types.data.leave_types.every((item) => Number(item.days) === 0)}
        >
          {types.data && <LeaveTypeChart leaveTypes={types.data.leave_types} />}
        </ChartCard>

        <ChartCard
          className="lg:col-span-2"
          title="Yearly leave usage"
          subtitle="Approved leave days in each of the last five years. Uses the department and leave type filters, not the dates."
          loading={!overview.data && overview.loading}
          error={overview.error}
          empty={overview.data && overview.data.yearly_usage.every((item) => Number(item.days) === 0)}
        >
          {overview.data && <YearlyChart years={overview.data.yearly_usage} />}
        </ChartCard>
      </div>

      {overview.data && <OnLeaveList items={overview.data.on_leave_today} count={overview.data.totals.on_leave_today} />}

      <Panel title="How to read these numbers">
        <ul className="list-disc space-y-1 pl-5 text-sm text-fg-2">
          <li>
            A request is counted in the period of its <strong>first day</strong>. A request from 30 March to 2 April
            counts entirely in March.
          </li>
          <li>
            Charts show <strong>approved</strong> leave unless you pick another status. The summary cards count every
            status.
          </li>
          <li>Days are working days: weekly days off and public holidays are not counted.</li>
          <li>
            The CSV contains the requests that match your filters (every status unless you choose one). Leave reasons
            are never exported.
          </li>
        </ul>
      </Panel>
    </div>
  )
}