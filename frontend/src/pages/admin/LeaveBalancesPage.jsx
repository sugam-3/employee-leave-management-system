import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Loader2, Pencil, Plus, Scale, Search } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import SelectField from '../../components/forms/SelectField'
import TextField from '../../components/forms/TextField'
import Pagination from '../../components/tables/Pagination'
import useApiQuery from '../../hooks/useApiQuery'
import useDebounce from '../../hooks/useDebounce'
import { listDepartments } from '../../services/departmentService'
import { listEmployees } from '../../services/employeeService'
import { allocateBalances, listBalances, listLeaveTypes, updateBalance } from '../../services/leaveService'
import { applyFieldErrors, getErrorMessage } from '../../utils/errors'
import { formatDays } from '../../utils/formatters'

const PAGE_SIZE = 10
const THIS_YEAR = new Date().getFullYear()
const YEARS = [THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1, THIS_YEAR + 2]
const selectClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30'

function AdjustModal({ balance, onClose, onSaved }) {
  const [submitting, setSubmitting] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ defaultValues: { allocated_days: balance.allocated_days } })

  const onSubmit = async (values) => {
    setSubmitting(true)
    try {
      await updateBalance(balance.id, values.allocated_days)
      toast.success('Allocation updated.')
      onSaved()
    } catch (error) {
      if (!applyFieldErrors(error, setError, ['allocated_days'])) toast.error(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open title="Adjust allocation" onClose={onClose}>
      <p className="mb-4 text-sm text-slate-600">
        {balance.employee.full_name} · {balance.leave_type.name} · {balance.year}
        <br />
        Used so far: {formatDays(balance.used_days)} day(s).
      </p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <TextField
          label="Allocated days"
          type="number"
          step="0.5"
          min="0"
          max="366"
          required
          error={errors.allocated_days?.message}
          {...register('allocated_days', {
            required: 'Enter the number of days',
            min: { value: 0, message: 'Cannot be negative' },
          })}
        />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function AllocateModal({ departments, leaveTypes, employees, onClose, onSaved }) {
  const [submitting, setSubmitting] = useState(false)
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm({
    defaultValues: {
      year: String(THIS_YEAR),
      scope: 'all',
      employee: '',
      department: '',
      leave_type: '',
      allocated_days: '',
    },
  })
  const scope = useWatch({ control, name: 'scope' })
  const leaveTypeId = useWatch({ control, name: 'leave_type' })

  const onSubmit = async (values) => {
    setSubmitting(true)
    try {
      const payload = { year: Number(values.year), scope: values.scope }
      if (values.scope === 'employee') payload.employee = Number(values.employee)
      if (values.scope === 'department') payload.department = Number(values.department)
      if (values.leave_type) {
        payload.leave_type = Number(values.leave_type)
        if (values.allocated_days) payload.allocated_days = values.allocated_days
      }

      const result = await allocateBalances(payload)
      toast.success(`Created ${result.created} balance(s). ${result.skipped} already existed and were left unchanged.`)
      onSaved()
    } catch (error) {
      if (!applyFieldErrors(error, setError, ['year', 'scope', 'employee', 'department', 'leave_type', 'allocated_days'])) {
        toast.error(getErrorMessage(error))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open title="Allocate leave balances" onClose={onClose} size="lg">
      <p className="mb-4 text-sm text-slate-600">
        Creates the balances that are missing. Balances that already exist are never changed here; use
        “Adjust” on a row for that.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Year" required error={errors.year?.message} {...register('year', { required: true })}>
            {YEARS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </SelectField>
          <SelectField label="For" required error={errors.scope?.message} {...register('scope')}>
            <option value="all">All active employees</option>
            <option value="department">One department</option>
            <option value="employee">One employee</option>
          </SelectField>
        </div>

        {scope === 'department' && (
          <SelectField
            label="Department"
            required
            error={errors.department?.message}
            {...register('department', { required: 'Select a department' })}
          >
            <option value="">Select a department</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </SelectField>
        )}

        {scope === 'employee' && (
          <SelectField
            label="Employee"
            required
            hint={employees.length >= 100 ? 'Showing the first 100 active employees.' : undefined}
            error={errors.employee?.message}
            {...register('employee', { required: 'Select an employee' })}
          >
            <option value="">Select an employee</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.full_name} ({employee.employee_code})
              </option>
            ))}
          </SelectField>
        )}

        <SelectField label="Leave type" error={errors.leave_type?.message} {...register('leave_type')}>
          <option value="">All active leave types (use each type’s yearly allowance)</option>
          {leaveTypes
            .filter((type) => type.is_active)
            .map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
        </SelectField>

        <TextField
          label="Custom number of days (optional)"
          type="number"
          step="0.5"
          min="0"
          max="366"
          disabled={!leaveTypeId}
          hint="Available when a single leave type is selected. Leave empty to use its yearly allowance."
          error={errors.allocated_days?.message}
          {...register('allocated_days')}
        />

        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Allocate
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function LeaveBalancesPage() {
  const [filters, setFilters] = useState({ search: '', year: String(THIS_YEAR), department: '', leave_type: '' })
  const [page, setPage] = useState(1)
  const [adjusting, setAdjusting] = useState(null)
  const [allocating, setAllocating] = useState(false)
  const debouncedSearch = useDebounce(filters.search)

  const { data: departmentData } = useApiQuery(listDepartments, { page_size: 100, ordering: 'name' })
  const { data: typeData } = useApiQuery(listLeaveTypes, { page_size: 100, ordering: 'name' })
  const { data: employeeData } = useApiQuery(listEmployees, { is_active: 'true', page_size: 100, ordering: 'full_name' })
  const departments = departmentData?.results ?? []
  const leaveTypes = typeData?.results ?? []

  const { data, loading, error, reload } = useApiQuery(listBalances, {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch,
    year: filters.year,
    department: filters.department,
    leave_type: filters.leave_type,
  })
  const rows = data?.results ?? []
  const count = data?.count ?? 0

  const updateFilter = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }))
    setPage(1)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">Allocate leave for a year and adjust individual balances.</p>
        <Button onClick={() => setAllocating(true)}>
          <Plus size={16} /> Allocate balances
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center">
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
            value={filters.year}
            onChange={(event) => updateFilter('year', event.target.value)}
            className={selectClass}
            aria-label="Filter by year"
          >
            {YEARS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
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
            value={filters.leave_type}
            onChange={(event) => updateFilter('leave_type', event.target.value)}
            className={selectClass}
            aria-label="Filter by leave type"
          >
            <option value="">All leave types</option>
            {leaveTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Employee</th>
                <th className="px-4 py-3 font-semibold">Leave type</th>
                <th className="px-4 py-3 font-semibold">Allocated</th>
                <th className="px-4 py-3 font-semibold">Used</th>
                <th className="px-4 py-3 font-semibold">Pending</th>
                <th className="px-4 py-3 font-semibold">Remaining</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-100 ${loading && rows.length ? 'opacity-60' : ''}`}>
              {loading && rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    <Loader2 className="mr-2 inline animate-spin" size={18} /> Loading balances...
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
                      icon={Scale}
                      title="No balances found"
                      message="Nothing is allocated for these filters yet. Use “Allocate balances” to create them."
                    />
                  </td>
                </tr>
              )}
              {!error &&
                rows.map((balance) => (
                  <tr key={balance.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{balance.employee.full_name}</p>
                      <p className="text-xs text-slate-500">
                        {balance.employee.employee_code} · {balance.employee.department}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {balance.leave_type.name}
                      {!balance.leave_type.is_paid && <span className="ml-2 text-xs text-slate-500">(unpaid)</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{formatDays(balance.allocated_days)}</td>
                    <td className="px-4 py-3 text-slate-700">{formatDays(balance.used_days)}</td>
                    <td className="px-4 py-3 text-slate-700">{formatDays(balance.pending_days)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{formatDays(balance.remaining_days)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="secondary" onClick={() => setAdjusting(balance)}>
                        <Pencil size={14} /> Adjust
                      </Button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </div>

      {adjusting && (
        <AdjustModal
          balance={adjusting}
          onClose={() => setAdjusting(null)}
          onSaved={() => {
            setAdjusting(null)
            reload()
          }}
        />
      )}

      {allocating && (
        <AllocateModal
          departments={departments}
          leaveTypes={leaveTypes}
          employees={employeeData?.results ?? []}
          onClose={() => setAllocating(false)}
          onSaved={() => {
            setAllocating(false)
            reload()
          }}
        />
      )}
    </div>
  )
}