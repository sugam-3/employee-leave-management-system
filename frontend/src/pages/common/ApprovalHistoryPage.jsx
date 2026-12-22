import { useState } from 'react'
import Button from '../../components/common/Button'
import PageToolbar from '../../components/common/PageToolbar'
import Panel from '../../components/common/Panel'
import { FilterBar, FilterDate, FilterSelect, SearchInput } from '../../components/forms/FilterControls'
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
    <div>
      <PageToolbar
        description={
          isHr
            ? 'Every decided leave request in the organization, most recent first.'
            : 'Decided requests from your team, most recent first.'
        }
      />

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
            <option value="">All outcomes</option>
            {DECIDED_STATUS_OPTIONS.map((option) => (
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
          {isHr && (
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
          )}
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
          showDecision
          detailPath={(application) => paths.detail(application.id)}
          emptyMessage={hasFilters ? 'No decided requests match these filters.' : 'No requests have been decided yet.'}
        />

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </Panel>
    </div>
  )
}