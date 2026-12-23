import { useState } from 'react'
import Button from '../../components/common/Button'
import PageToolbar from '../../components/common/PageToolbar'
import Panel from '../../components/common/Panel'
import { FilterBar, FilterDate, FilterSelect, SearchInput } from '../../components/forms/FilterControls'
import ApplicationsTable from '../../components/tables/ApplicationsTable'
import Pagination from '../../components/tables/Pagination'
import useApiQuery from '../../hooks/useApiQuery'
import useDebounce from '../../hooks/useDebounce'
import { listDepartments } from '../../services/departmentService'
import { listApplications, listLeaveTypes } from '../../services/leaveService'
import { STATUS_OPTIONS } from '../../utils/leave'

const PAGE_SIZE = 10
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
    <div>
      <PageToolbar description="Every leave application in the organization." />

      <Panel padded={false} className="overflow-hidden">
        <FilterBar>
          <SearchInput
            className="w-full lg:w-72"
            placeholder="Search by employee name or code..."
            value={filters.search}
            onChange={(value) => updateFilter('search', value)}
          />
          <FilterSelect
            label="Filter by status"
            value={filters.status}
            onChange={(value) => updateFilter('status', value)}
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Filter by leave type"
            value={filters.leave_type}
            onChange={(value) => updateFilter('leave_type', value)}
          >
            <option value="">All leave types</option>
            {(typeData?.results ?? []).map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Filter by department"
            value={filters.department}
            onChange={(value) => updateFilter('department', value)}
          >
            <option value="">All departments</option>
            {(departmentData?.results ?? []).map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </FilterSelect>
          <FilterDate label="From" value={filters.from_date} onChange={(value) => updateFilter('from_date', value)} />
          <FilterDate label="To" value={filters.to_date} onChange={(value) => updateFilter('to_date', value)} />
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFilters(EMPTY_FILTERS)
                setPage(1)
              }}
            >
              Clear filters
            </Button>
          )}
        </FilterBar>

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
      </Panel>
    </div>
  )
}