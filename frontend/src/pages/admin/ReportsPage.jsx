import { useState } from 'react'
import {
  AlertTriangle,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Plane,
  Users,
  XCircle,
} from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import OnLeaveList from '../../components/dashboard/OnLeaveList'
import StatCard from '../../components/dashboard/StatCard'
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
const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30'

function Field({ label, children }) {
  return (
    <label className="block text-xs font-medium text-slate-600">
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
      {/* Filters */}
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Start date">
            <input
              type="date"
              value={filters.start_date}
              onChange={(event) => update('start_date', event.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="End date">
            <input
              type="date"
              value={filters.end_date}
              min={filters.start_date || undefined}
              onChange={(event) => update('end_date', event.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Department">
            <select value={filters.department} onChange={(event) => update('department', event.target.value)} className={inputClass}>
              <option value="">All departments</option>
              {(departmentData?.results ?? []).map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Leave type">
            <select value={filters.leave_type} onChange={(event) => update('leave_type', event.target.value)} className={inputClass}>
              <option value="">All leave types</option>
              {(typeData?.results ?? []).map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Application status">
            <select value={filters.status} onChange={(event) => update('status', event.target.value)} className={inputClass}>
              <option value="">Approved (default)</option>
              <option value="PENDING">Pending</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </Field>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setFilters((current) => ({ ...current, ...THIS_YEAR }))}>
            This year
          </Button>
          <Button variant="secondary" onClick={() => setFilters((current) => ({ ...current, ...LAST_YEAR }))}>
            Last year
          </Button>
          <Button variant="secondary" onClick={() => setFilters(DEFAULT_FILTERS)}>
            Reset filters
          </Button>
          <Button onClick={handleDownload} loading={downloading} className="sm:ml-auto">
            <Download size={16} /> Download CSV
          </Button>
        </div>
      </section>

      {filterError && (
        <div className="flex gap-2 rounded-2xl bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 shrink-0" size={16} />
          <span>{filterError}</span>
        </div>
      )}

      {/* Summary numbers */}
      <section>
        <h3 className="mb-3 font-semibold text-slate-900">Summary</h3>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={Users} label="Total employees" value={totals?.employees ?? '—'} hint="active accounts" />
          <StatCard icon={Building2} label="Total departments" value={totals?.departments ?? '—'} hint="active" tone="slate" />
          <StatCard icon={ClipboardList} label="Applications in period" value={totals?.applications ?? '—'} hint="every status" tone="slate" />
          <StatCard icon={Clock} label="Pending" value={totals?.pending ?? '—'} tone="amber" />
          <StatCard icon={CheckCircle2} label="Approved" value={totals?.approved ?? '—'} tone="green" />
          <StatCard icon={XCircle} label="Rejected" value={totals?.rejected ?? '—'} tone="red" />
          <StatCard
            icon={CalendarCheck2}
            label="Approved leave days"
            value={totals ? formatDays(totals.approved_days) : '—'}
            hint="in the period"
          />
          <StatCard icon={Plane} label="Employees on leave" value={totals?.on_leave_today ?? '—'} hint="today" tone="slate" />
        </div>
      </section>

      {/* Charts */}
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

      <section className="rounded-2xl bg-slate-100 p-5 text-sm text-slate-600">
        <h3 className="mb-2 font-semibold text-slate-800">How to read these numbers</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>A request is counted in the period of its <strong>first day</strong>. A request from 30 March to 2 April counts entirely in March.</li>
          <li>Charts show <strong>approved</strong> leave unless you pick another status. The summary cards count every status.</li>
          <li>Days are working days: weekly days off and public holidays are not counted.</li>
          <li>The CSV contains the requests that match your filters (every status unless you choose one). Leave reasons are never exported.</li>
        </ul>
      </section>
    </div>
  )
}