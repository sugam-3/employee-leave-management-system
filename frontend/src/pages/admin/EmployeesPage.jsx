import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, ArrowUpDown, Loader2, Plus, Search, UserCheck, UserX, Users } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import StatusBadge from '../../components/common/StatusBadge'
import Pagination from '../../components/tables/Pagination'
import { useAuth } from '../../context/AuthContext'
import useApiQuery from '../../hooks/useApiQuery'
import useDebounce from '../../hooks/useDebounce'
import { listDepartments } from '../../services/departmentService'
import { deactivateEmployee, listEmployees, updateEmployee } from '../../services/employeeService'
import { getErrorMessage } from '../../utils/errors'
import { ROLE_LABELS } from '../../utils/roles'

const PAGE_SIZE = 10
const selectClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30'

function SortHeader({ label, field, ordering, onSort }) {
  const active = ordering === field || ordering === `-${field}`
  const Icon = !active ? ArrowUpDown : ordering.startsWith('-') ? ArrowDown : ArrowUp
  return (
    <th className="px-4 py-3 font-semibold">
      <button onClick={() => onSort(field)} className="inline-flex items-center gap-1 uppercase tracking-wide">
        {label}
        <Icon size={14} className={active ? 'text-primary' : 'text-slate-400'} />
      </button>
    </th>
  )
}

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
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">Create accounts, assign departments and reporting managers.</p>
        <Link to="/admin/employees/create">
          <Button>
            <Plus size={16} /> Add employee
          </Button>
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
            <input
              value={filters.search}
              onChange={(event) => updateFilter('search', event.target.value)}
              placeholder="Search by name, code, email or job title..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-10 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <select
            value={filters.department}
            onChange={(event) => updateFilter('department', event.target.value)}
            className={selectClass}
            aria-label="Filter by department"
          >
            <option value="">All departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
          <select
            value={filters.status}
            onChange={(event) => updateFilter('status', event.target.value)}
            className={selectClass}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
          <select
            value={filters.role}
            onChange={(event) => updateFilter('role', event.target.value)}
            className={selectClass}
            aria-label="Filter by role"
          >
            <option value="">All roles</option>
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <SortHeader label="Name" field="full_name" ordering={ordering} onSort={toggleSort} />
                <SortHeader label="Code" field="employee_code" ordering={ordering} onSort={toggleSort} />
                <SortHeader label="Department" field="department__name" ordering={ordering} onSort={toggleSort} />
                <th className="px-4 py-3 font-semibold uppercase tracking-wide">Job title</th>
                <th className="px-4 py-3 font-semibold uppercase tracking-wide">Manager</th>
                <th className="px-4 py-3 font-semibold uppercase tracking-wide">Status</th>
                <th className="px-4 py-3 text-right font-semibold uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-100 ${loading && rows.length ? 'opacity-60' : ''}`}>
              {loading && rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    <Loader2 className="mr-2 inline animate-spin" size={18} /> Loading employees...
                  </td>
                </tr>
              )}
              {error && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <p className="text-red-600">{error}</p>
                    <Button variant="secondary" className="mt-3" onClick={reload}>
                      Try again
                    </Button>
                  </td>
                </tr>
              )}
              {!loading && !error && rows.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon={Users}
                      title="No employees found"
                      message={
                        hasFilters
                          ? 'No one matches the current search or filters.'
                          : 'Add your first employee to get started.'
                      }
                    >
                      {hasFilters && (
                        <Button variant="secondary" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      )}
                    </EmptyState>
                  </td>
                </tr>
              )}
              {!error &&
                rows.map((employee) => {
                  const isSelf = user.employee?.id === employee.id
                  return (
                    <tr key={employee.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{employee.full_name}</p>
                        <p className="text-xs text-slate-500">
                          {employee.email} · {ROLE_LABELS[employee.role]}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{employee.employee_code}</td>
                      <td className="px-4 py-3 text-slate-700">{employee.department.name}</td>
                      <td className="px-4 py-3 text-slate-700">{employee.job_title}</td>
                      <td className="px-4 py-3 text-slate-700">{employee.manager?.full_name || '—'}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={employee.is_active ? 'ACTIVE' : 'INACTIVE'} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Link to={`/admin/employees/${employee.id}`}>
                            <Button variant="secondary">View / Edit</Button>
                          </Link>
                          {!isSelf &&
                            (employee.is_active ? (
                              <Button variant="secondary" onClick={() => setToDeactivate(employee)}>
                                <UserX size={14} /> Deactivate
                              </Button>
                            ) : (
                              <Button variant="secondary" onClick={() => reactivate(employee)}>
                                <UserCheck size={14} /> Activate
                              </Button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </div>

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