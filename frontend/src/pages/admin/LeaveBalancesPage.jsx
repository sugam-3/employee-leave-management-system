import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Pencil, Plus, Scale } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import PageToolbar from '../../components/common/PageToolbar'
import Panel from '../../components/common/Panel'
import { ErrorBlock, LoadingBlock } from '../../components/common/QueryStates'
import { FilterBar, FilterSelect, SearchInput } from '../../components/forms/FilterControls'
import SelectField from '../../components/forms/SelectField'
import TextField from '../../components/forms/TextField'
import Pagination from '../../components/tables/Pagination'
import { ResponsiveTable, TableCell, TableRow, TableStateRow } from '../../components/tables/ResponsiveTable'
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
const COLUMNS = [
  { label: 'Employee' },
  { label: 'Leave type' },
  { label: 'Allocated' },
  { label: 'Used' },
  { label: 'Pending' },
  { label: 'Remaining' },
  { label: 'Actions', align: 'right' },
]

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
      <p className="mb-4 text-sm text-fg-2">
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
      <p className="mb-4 text-sm text-fg-2">
        Creates the balances that are missing. Balances that already exist are never changed here; use “Adjust” on a row
        for that.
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
    <div>
      <PageToolbar description="Allocate leave for a year and adjust individual balances.">
        <Button onClick={() => setAllocating(true)}>
          <Plus size={16} aria-hidden="true" /> Allocate balances
        </Button>
      </PageToolbar>

      <Panel padded={false} className="overflow-hidden">
        <FilterBar>
          <SearchInput
            className="w-full lg:w-72"
            placeholder="Search by employee name or code..."
            value={filters.search}
            onChange={(value) => updateFilter('search', value)}
          />
          <FilterSelect label="Filter by year" value={filters.year} onChange={(value) => updateFilter('year', value)}>
            {YEARS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </FilterSelect>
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
          <FilterSelect
            label="Filter by leave type"
            value={filters.leave_type}
            onChange={(value) => updateFilter('leave_type', value)}
          >
            <option value="">All leave types</option>
            {leaveTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </FilterSelect>
        </FilterBar>

        <ResponsiveTable columns={COLUMNS} busy={loading && rows.length > 0}>
          {loading && rows.length === 0 && (
            <TableStateRow colSpan={COLUMNS.length}>
              <LoadingBlock label="Loading balances..." className="py-12" />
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
                icon={Scale}
                title="No balances found"
                message="Nothing is allocated for these filters yet. Use “Allocate balances” to create them."
              />
            </TableStateRow>
          )}
          {!error &&
            rows.map((balance) => (
              <TableRow key={balance.id}>
                <TableCell label="Employee" wide>
                  <p className="font-medium">{balance.employee.full_name}</p>
                  <p className="text-xs text-fg-2">
                    {balance.employee.employee_code} · {balance.employee.department}
                  </p>
                </TableCell>
                <TableCell label="Leave type" wide>
                  {balance.leave_type.name}
                  {!balance.leave_type.is_paid && <span className="ml-2 text-xs text-fg-2">(unpaid)</span>}
                </TableCell>
                <TableCell label="Allocated">{formatDays(balance.allocated_days)}</TableCell>
                <TableCell label="Used">{formatDays(balance.used_days)}</TableCell>
                <TableCell label="Pending">{formatDays(balance.pending_days)}</TableCell>
                <TableCell label="Remaining">
                  <span className="font-medium">{formatDays(balance.remaining_days)}</span>
                </TableCell>
                <TableCell wide align="right">
                  <Button variant="secondary" size="sm" onClick={() => setAdjusting(balance)}>
                    <Pencil size={14} aria-hidden="true" /> Adjust
                  </Button>
                </TableCell>
              </TableRow>
            ))}
        </ResponsiveTable>

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </Panel>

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