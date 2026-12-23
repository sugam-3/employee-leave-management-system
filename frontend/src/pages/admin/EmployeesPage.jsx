import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, UserCheck, UserX, Users } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import { buttonClass } from '../../components/common/buttonStyles'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import PageToolbar from '../../components/common/PageToolbar'
import Panel from '../../components/common/Panel'
import { ErrorBlock, LoadingBlock } from '../../components/common/QueryStates'
import StatusBadge from '../../components/common/StatusBadge'
import { FilterBar, FilterSelect, SearchInput } from '../../components/forms/FilterControls'
import Pagination from '../../components/tables/Pagination'
import { ResponsiveTable, TableCell, TableRow, TableStateRow } from '../../components/tables/ResponsiveTable'
import { useAuth } from '../../context/AuthContext'
import useApiQuery from '../../hooks/useApiQuery'
import useDebounce from '../../hooks/useDebounce'
import { listDepartments } from '../../services/departmentService'
import { deactivateEmployee, listEmployees, updateEmployee } from '../../services/employeeService'
import { getErrorMessage } from '../../utils/errors'
import { ROLE_LABELS } from '../../utils/roles'

const PAGE_SIZE = 10
const COLUMNS = [
  { label: 'Name', field: 'full_name' },
  { label: 'Code', field: 'employee_code' },
  { label: 'Department', field: 'department__name' },
  { label: 'Job title' },
  { label: 'Manager' },
  { label: 'Status' },
  { label: 'Actions', align: 'right' },
]

export default function EmployeesPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const [filters, setFilters] = useState({
    search: '',
    department: searchParams.get('department') || '', // set when arriving from the Departments page
    status: 'true',
    role: '',
  })
  const [ordering, setOrdering] = useState('full_name')
  const [page, setPage] = useState(1)
  const [toDeactivate, setToDeactivate] = useState(null)
  const [busy, setBusy] = useState(false)
  const debouncedSearch = useDebounce(filters.search)

  const { data: departmentData } = useApiQuery(listDepartments, { page_size: 100, ordering: 'name' })
  const departments = departmentData?.results ?? []

  const { data, loading, error, reload } = useApiQuery(listEmployees, {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch,
    department: filters.department,
    is_active: filters.status,
    role: filters.role,
    ordering,
  })
  const rows = data?.results ?? []
  const count = data?.count ?? 0

  const updateFilter = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }))
    setPage(1)
  }
  const clearFilters = () => {
    setFilters({ search: '', department: '', status: '', role: '' })
    setPage(1)
  }
  const toggleSort = (field) => {
    setOrdering((current) => (current === field ? `-${field}` : field))
    setPage(1)
  }

  // If the last row of a later page disappears, step back one page instead of asking for a page that no longer exists
  const refreshAfterChange = () => {
    if (rows.length === 1 && page > 1 && filters.status !== '') setPage(page - 1)
    else reload()
  }

  const confirmDeactivate = async () => {
    setBusy(true)
    try {
      await deactivateEmployee(toDeactivate.id)
      toast.success(`${toDeactivate.full_name} has been deactivated.`)
      refreshAfterChange()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
      setToDeactivate(null)
    }
  }

  const reactivate = async (employee) => {
    try {
      await updateEmployee(employee.id, { is_active: true })
      toast.success(`${employee.full_name} is active again.`)
      refreshAfterChange()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const hasFilters = filters.search || filters.department || filters.status || filters.role

  return (
    <div>
      <PageToolbar description="Create accounts, assign departments and reporting managers.">
        <Link to="/admin/employees/create" className={buttonClass()}>
          <Plus size={16} aria-hidden="true" /> Add employee
        </Link>
      </PageToolbar>

      <Panel padded={false} className="overflow-hidden">
        <FilterBar>
          <SearchInput
            className="w-full lg:flex-1"
            placeholder="Search by name, code, email or job title..."
            value={filters.search}
            onChange={(value) => updateFilter('search', value)}
          />
          <FilterSelect
            label="Filter by department"
            value={filters.department}
            onChange={(value) => updateFilter('department', value)}
          >
            <option value="">All departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect label="Filter by status" value={filters.status} onChange={(value) => updateFilter('status', value)}>
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </FilterSelect>
          <FilterSelect label="Filter by role" value={filters.role} onChange={(value) => updateFilter('role', value)}>
            <option value="">All roles</option>
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </FilterSelect>
        </FilterBar>

        <ResponsiveTable columns={COLUMNS} busy={loading && rows.length > 0} ordering={ordering} onSort={toggleSort}>
          {loading && rows.length === 0 && (
            <TableStateRow colSpan={COLUMNS.length}>
              <LoadingBlock label="Loading employees..." className="py-12" />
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
                title="No employees found"
                message={
                  hasFilters ? 'No one matches the current search or filters.' : 'Add your first employee to get started.'
                }
              >
                {hasFilters && (
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear filters
                  </Button>
                )}
              </EmptyState>
            </TableStateRow>
          )}
          {!error &&
            rows.map((employee) => {
              const isSelf = user.employee?.id === employee.id
              return (
                <TableRow key={employee.id}>
                  <TableCell label="Name" wide>
                    <p className="font-medium">{employee.full_name}</p>
                    <p className="text-xs text-fg-2">
                      {employee.email} · {ROLE_LABELS[employee.role]}
                    </p>
                  </TableCell>
                  <TableCell label="Code">{employee.employee_code}</TableCell>
                  <TableCell label="Department">{employee.department.name}</TableCell>
                  <TableCell label="Job title">{employee.job_title}</TableCell>
                  <TableCell label="Manager">{employee.manager?.full_name || '—'}</TableCell>
                  <TableCell label="Status">
                    <StatusBadge status={employee.is_active ? 'ACTIVE' : 'INACTIVE'} />
                  </TableCell>
                  <TableCell wide align="right">
                    <div className="flex flex-wrap gap-2 md:justify-end">
                      <Link
                        to={`/admin/employees/${employee.id}`}
                        className={buttonClass({ variant: 'secondary', size: 'sm' })}
                      >
                        View / Edit
                      </Link>
                      {!isSelf &&
                        (employee.is_active ? (
                          <Button variant="secondary" size="sm" onClick={() => setToDeactivate(employee)}>
                            <UserX size={14} aria-hidden="true" /> Deactivate
                          </Button>
                        ) : (
                          <Button variant="secondary" size="sm" onClick={() => reactivate(employee)}>
                            <UserCheck size={14} aria-hidden="true" /> Activate
                          </Button>
                        ))}
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
        </ResponsiveTable>

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </Panel>

      <ConfirmDialog
        open={Boolean(toDeactivate)}
        title="Deactivate employee?"
        message={`${toDeactivate?.full_name} will no longer be able to sign in, and will be signed out everywhere. Their leave history is kept.`}
        confirmLabel="Deactivate"
        loading={busy}
        onConfirm={confirmDeactivate}
        onCancel={() => setToDeactivate(null)}
      />
    </div>
  )
}