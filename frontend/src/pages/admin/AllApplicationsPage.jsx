import { useState } from 'react'
import { Search } from 'lucide-react'
import Button from '../../components/common/Button'
import ApplicationsTable from '../../components/tables/ApplicationsTable'
import Pagination from '../../components/tables/Pagination'
import useApiQuery from '../../hooks/useApiQuery'
import useDebounce from '../../hooks/useDebounce'
import { listDepartments } from '../../services/departmentService'
import { listApplications, listLeaveTypes } from '../../services/leaveService'
import { STATUS_OPTIONS } from '../../utils/leave'

const PAGE_SIZE = 10
const inputClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30'
const EMPTY_FILTERS = { search: '', status: '', leave_type: '', department: '', from_date: '', to_date: '' }

export default function AllApplicationsPage() {
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(filters.search)

  const { data: departmentData } = useApiQuery(listDepartments, { page_size: 100, ordering: 'name' })
  const { data: typeData } = useApiQuery(listLeaveTypes, { page_size: 100, ordering: 'name' })
  const { data, loading, error, reload } = useApiQuery(listApplications, {
    page,
    page_size: PAGE_SIZE,
    ...filters,
    search: debouncedSearch,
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
      <p className="text-sm text-slate-500">Every leave application in the organization.</p>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="space-y-3 border-b border-slate-200 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
              <input
                value={filters.search}
                onChange={(event) => updateFilter('search', event.target.value)}
                placeholder="Search by employee name or code..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-10 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
              />
            </div>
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
            <select
              value={filters.department}
              onChange={(event) => updateFilter('department', event.target.value)}
              className={inputClass}
              aria-label="Filter by department"
            >
              <option value="">All departments</option>
              {(departmentData?.results ?? []).map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-3">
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
        </div>

        <ApplicationsTable
          rows={rows}
          loading={loading}
          error={error}
          onRetry={reload}
          showEmployee
          detailPath={(application) => `/admin/applications/${application.id}`}
          emptyMessage={hasFilters ? 'No applications match these filters.' : 'No leave has been requested yet.'}
        />

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </div>
    </div>
  )
}