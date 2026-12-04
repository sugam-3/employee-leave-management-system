import { useState } from 'react'
import { Search } from 'lucide-react'
import Button from '../../components/common/Button'
import ApplicationsTable from '../../components/tables/ApplicationsTable'
import Pagination from '../../components/tables/Pagination'
import { useAuth } from '../../context/AuthContext'
import useApiQuery from '../../hooks/useApiQuery'
import useDebounce from '../../hooks/useDebounce'
import { listHistory } from '../../services/approvalService'
import { listDepartments } from '../../services/departmentService'
import { listLeaveTypes } from '../../services/leaveService'
import { approvalPaths, DECIDED_STATUS_OPTIONS } from '../../utils/leave'
import { ROLES } from '../../utils/roles'

const PAGE_SIZE = 10
const inputClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30'
const EMPTY_FILTERS = { search: '', status: '', leave_type: '', department: '', from_date: '', to_date: '' }

async function fetchDepartments({ enabled }) {
  return enabled ? listDepartments({ page_size: 100, ordering: 'name' }) : null
}

export default function ApprovalHistoryPage() {
  const { user } = useAuth()
  const paths = approvalPaths(user.role)
  const isHr = user.role === ROLES.HR_ADMIN
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(filters.search)

  const { data: typeData } = useApiQuery(listLeaveTypes, { page_size: 100, ordering: 'name' })
  const { data: departmentData } = useApiQuery(fetchDepartments, { enabled: isHr })
  const { data, loading, error, reload } = useApiQuery(listHistory, {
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
      <p className="text-sm text-slate-500">
        {isHr
          ? 'Every decided leave request in the organization, most recent first.'
          : 'Decided requests from your team, most recent first.'}
      </p>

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
              <option value="">All outcomes</option>
              {DECIDED_STATUS_OPTIONS.map((option) => (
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
            {isHr && (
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
            )}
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
          showDecision
          detailPath={(application) => paths.detail(application.id)}
          emptyMessage={hasFilters ? 'No decided requests match these filters.' : 'No requests have been decided yet.'}
        />

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </div>
    </div>
  )
}