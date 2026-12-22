import { useState } from 'react'
import { Users } from 'lucide-react'
import EmptyState from '../../components/common/EmptyState'
import PageToolbar from '../../components/common/PageToolbar'
import Panel from '../../components/common/Panel'
import { ErrorBlock, LoadingBlock } from '../../components/common/QueryStates'
import { FilterBar, SearchInput } from '../../components/forms/FilterControls'
import Pagination from '../../components/tables/Pagination'
import { ResponsiveTable, TableCell, TableRow, TableStateRow } from '../../components/tables/ResponsiveTable'
import useApiQuery from '../../hooks/useApiQuery'
import useDebounce from '../../hooks/useDebounce'
import { listEmployees } from '../../services/employeeService'
import { formatDate } from '../../utils/formatters'

const PAGE_SIZE = 10
const COLUMNS = [
  { label: 'Name' },
  { label: 'Code' },
  { label: 'Job title' },
  { label: 'Phone' },
  { label: 'Hire date' },
]

export default function TeamPage() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(search)

  const { data, loading, error, reload } = useApiQuery(listEmployees, {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch,
    is_active: 'true',
    ordering: 'full_name',
  })
  const rows = data?.results ?? []
  const count = data?.count ?? 0

  return (
    <div>
      <PageToolbar description="The employees who report to you." />

      <Panel padded={false} className="overflow-hidden">
        <FilterBar>
          <SearchInput
            className="w-full lg:max-w-sm"
            placeholder="Search your team..."
            value={search}
            onChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
          />
        </FilterBar>

        <ResponsiveTable columns={COLUMNS} busy={loading && rows.length > 0}>
          {loading && rows.length === 0 && (
            <TableStateRow colSpan={COLUMNS.length}>
              <LoadingBlock label="Loading your team..." className="py-12" />
            </TableStateRow>
          )}
          {error && (
            <TableStateRow colSpan={COLUMNS.length}>
              <ErrorBlock message={error} onRetry={reload} />
            </TableStateRow>
          )}
          {!loading && !error && rows.length === 0 && (
            <TableStateRow colSpan={COLUMNS.length}>
              <EmptyState
                icon={Users}
                title="No team members found"
                message={
                  debouncedSearch
                    ? 'No one on your team matches that search.'
                    : 'No employees are assigned to you yet. HR assigns reporting managers.'
                }
              />
            </TableStateRow>
          )}
          {!error &&
            rows.map((employee) => (
              <TableRow key={employee.id}>
                <TableCell label="Name" wide>
                  <p className="font-medium text-fg">{employee.full_name}</p>
                  <p className="text-xs text-fg-2">{employee.email}</p>
                </TableCell>
                <TableCell label="Code">{employee.employee_code}</TableCell>
                <TableCell label="Job title">
                  {employee.job_title}
                  <span className="block text-xs text-fg-2">{employee.department.name}</span>
                </TableCell>
                <TableCell label="Phone">{employee.phone || '—'}</TableCell>
                <TableCell label="Hire date">{formatDate(employee.hire_date)}</TableCell>
              </TableRow>
            ))}
        </ResponsiveTable>

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </Panel>
    </div>
  )
}