import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import Button from '../../components/common/Button'
import { buttonClass } from '../../components/common/buttonStyles'
import PageToolbar from '../../components/common/PageToolbar'
import Panel from '../../components/common/Panel'
import { FilterBar, FilterDate, FilterSelect } from '../../components/forms/FilterControls'
import ApplicationsTable from '../../components/tables/ApplicationsTable'
import Pagination from '../../components/tables/Pagination'
import { useAuth } from '../../context/AuthContext'
import useApiQuery from '../../hooks/useApiQuery'
import { listLeaveTypes, listMyApplications } from '../../services/leaveService'
import { leavePaths, STATUS_OPTIONS } from '../../utils/leave'

const PAGE_SIZE = 10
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
    <div>
      <PageToolbar description="Everything you have requested, and what happened to it.">
        <Link to={paths.apply} className={buttonClass()}>
          <Plus size={16} aria-hidden="true" /> Apply for leave
        </Link>
      </PageToolbar>

      <Panel padded={false} className="overflow-hidden">
        <FilterBar>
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
          detailPath={(application) => `${paths.list}/${application.id}`}
          emptyMessage={hasFilters ? 'No applications match these filters.' : 'You have not applied for leave yet.'}
        />

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </Panel>
    </div>
  )
}