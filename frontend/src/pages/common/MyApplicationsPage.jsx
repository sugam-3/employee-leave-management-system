import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import Button from '../../components/common/Button'
import ApplicationsTable from '../../components/tables/ApplicationsTable'
import Pagination from '../../components/tables/Pagination'
import { useAuth } from '../../context/AuthContext'
import useApiQuery from '../../hooks/useApiQuery'
import { listLeaveTypes, listMyApplications } from '../../services/leaveService'
import { leavePaths, STATUS_OPTIONS } from '../../utils/leave'

const PAGE_SIZE = 10
const inputClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30'
const EMPTY_FILTERS = { status: '', leave_type: '', from_date: '', to_date: '' }

export default function MyApplicationsPage() {
  const { user } = useAuth()
  const paths = leavePaths(user.role)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [page, setPage] = useState(1)

  const { data: typeData } = useApiQuery(listLeaveTypes, { page_size: 100, ordering: 'name' })
  const { data, loading, error, reload } = useApiQuery(listMyApplications, {
    page,
    page_size: PAGE_SIZE,
    ...filters,
  })
  const rows = data?.results ?? []
  const count = data?.count ?? 0
  const hasFilters = Object.values(filters).some(Boolean)

  const updateFilter = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }))
    setPage(1)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">Everything you have requested, and what happened to it.</p>
        <Link to={paths.apply}>
          <Button>
            <Plus size={16} /> Apply for leave
          </Button>
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center">
          <select
            value={filters.status}
            onChange={(event) => updateFilter('status', event.target.value)}
            className={inputClass}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            value={filters.leave_type}
            onChange={(event) => updateFilter('leave_type', event.target.value)}
            className={inputClass}
            aria-label="Filter by leave type"
          >
            <option value="">All leave types</option>
            {(typeData?.results ?? []).map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            From
            <input
              type="date"
              value={filters.from_date}
              onChange={(event) => updateFilter('from_date', event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            To
            <input
              type="date"
              value={filters.to_date}
              onChange={(event) => updateFilter('to_date', event.target.value)}
              className={inputClass}
            />
          </label>
          {hasFilters && (
            <Button
              variant="secondary"
              onClick={() => {
                setFilters(EMPTY_FILTERS)
                setPage(1)
              }}
            >
              Clear filters
            </Button>
          )}
        </div>

        <ApplicationsTable
          rows={rows}
          loading={loading}
          error={error}
          onRetry={reload}
          detailPath={(application) => `${paths.list}/${application.id}`}
          emptyMessage={hasFilters ? 'No applications match these filters.' : 'You have not applied for leave yet.'}
        />

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </div>
    </div>
  )
}