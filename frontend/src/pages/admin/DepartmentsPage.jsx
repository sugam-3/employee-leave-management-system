import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { Building2, Pencil, Plus, Power, PowerOff } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import PageToolbar from '../../components/common/PageToolbar'
import Panel from '../../components/common/Panel'
import { ErrorBlock, LoadingBlock } from '../../components/common/QueryStates'
import StatusBadge from '../../components/common/StatusBadge'
import { FilterBar, FilterSelect, SearchInput } from '../../components/forms/FilterControls'
import TextAreaField from '../../components/forms/TextAreaField'
import TextField from '../../components/forms/TextField'
import Pagination from '../../components/tables/Pagination'
import { ResponsiveTable, TableCell, TableRow, TableStateRow } from '../../components/tables/ResponsiveTable'
import useApiQuery from '../../hooks/useApiQuery'
import useDebounce from '../../hooks/useDebounce'
import {
  createDepartment,
  deactivateDepartment,
  listDepartments,
  updateDepartment,
} from '../../services/departmentService'
import { applyFieldErrors, getErrorMessage } from '../../utils/errors'

const PAGE_SIZE = 10
const COLUMNS = [
  { label: 'Name' },
  { label: 'Description' },
  { label: 'Active employees' },
  { label: 'Status' },
  { label: 'Actions', align: 'right' },
]

function DepartmentModal({ department, onClose, onSaved }) {
  const [submitting, setSubmitting] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    defaultValues: { name: department?.name ?? '', description: department?.description ?? '' },
  })

  const onSubmit = async (values) => {
    setSubmitting(true)
    try {
      const payload = { name: values.name.trim(), description: values.description.trim() }
      if (department) {
        await updateDepartment(department.id, payload)
        toast.success('Department updated.')
      } else {
        await createDepartment(payload)
        toast.success('Department created.')
      }
      onSaved()
    } catch (error) {
      if (!applyFieldErrors(error, setError, ['name', 'description'])) {
        toast.error(getErrorMessage(error))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open title={department ? 'Edit department' : 'New department'} onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <TextField
          label="Name"
          required
          error={errors.name?.message}
          {...register('name', {
            required: 'Name is required',
            maxLength: { value: 100, message: 'Use at most 100 characters' },
          })}
        />
        <TextAreaField label="Description" error={errors.description?.message} {...register('description')} />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {department ? 'Save changes' : 'Create department'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function DepartmentsPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState(null) // null = closed, { department } = open (department null = create)
  const [toDeactivate, setToDeactivate] = useState(null)
  const [busy, setBusy] = useState(false)
  const debouncedSearch = useDebounce(search)

  const { data, loading, error, reload } = useApiQuery(listDepartments, {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch,
    is_active: status,
    ordering: 'name',
  })
  const rows = data?.results ?? []
  const count = data?.count ?? 0

  // If the last row of a later page disappears, step back one page instead of asking for a page that no longer exists
  const refreshAfterChange = () => {
    if (rows.length === 1 && page > 1 && status !== '') setPage(page - 1)
    else reload()
  }

  const confirmDeactivate = async () => {
    setBusy(true)
    try {
      await deactivateDepartment(toDeactivate.id)
      toast.success(`${toDeactivate.name} has been deactivated.`)
      refreshAfterChange()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
      setToDeactivate(null)
    }
  }

  const activate = async (department) => {
    try {
      await updateDepartment(department.id, { is_active: true })
      toast.success(`${department.name} is active again.`)
      refreshAfterChange()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div>
      <PageToolbar description="Create and manage the departments employees belong to.">
        <Button onClick={() => setModal({ department: null })}>
          <Plus size={16} aria-hidden="true" /> New department
        </Button>
      </PageToolbar>

      <Panel padded={false} className="overflow-hidden">
        <FilterBar>
          <SearchInput
            className="w-full lg:max-w-sm"
            placeholder="Search departments..."
            value={search}
            onChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
          />
          <FilterSelect
            label="Filter by status"
            value={status}
            onChange={(value) => {
              setStatus(value)
              setPage(1)
            }}
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </FilterSelect>
        </FilterBar>

        <ResponsiveTable columns={COLUMNS} busy={loading && rows.length > 0}>
          {loading && rows.length === 0 && (
            <TableStateRow colSpan={COLUMNS.length}>
              <LoadingBlock label="Loading departments..." className="py-12" />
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
                icon={Building2}
                title="No departments found"
                message="Try a different search or filter, or create a new department."
              />
            </TableStateRow>
          )}
          {!error &&
            rows.map((department) => (
              <TableRow key={department.id}>
                <TableCell label="Name" wide>
                  <span className="font-medium">{department.name}</span>
                </TableCell>
                <TableCell label="Description" wide className="text-fg-2 md:max-w-xs">
                  <span className="line-clamp-2">{department.description || '—'}</span>
                </TableCell>
                <TableCell label="Active employees">
                  <Link
                    to={`/admin/employees?department=${department.id}`}
                    className="font-medium text-accent-ink hover:underline"
                  >
                    {department.employee_count}
                  </Link>
                </TableCell>
                <TableCell label="Status">
                  <StatusBadge status={department.is_active ? 'ACTIVE' : 'INACTIVE'} />
                </TableCell>
                <TableCell wide align="right">
                  <div className="flex flex-wrap gap-2 md:justify-end">
                    <Button variant="secondary" size="sm" onClick={() => setModal({ department })}>
                      <Pencil size={14} aria-hidden="true" /> Edit
                    </Button>
                    {department.is_active ? (
                      <Button variant="secondary" size="sm" onClick={() => setToDeactivate(department)}>
                        <PowerOff size={14} aria-hidden="true" /> Deactivate
                      </Button>
                    ) : (
                      <Button variant="secondary" size="sm" onClick={() => activate(department)}>
                        <Power size={14} aria-hidden="true" /> Activate
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
        </ResponsiveTable>

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </Panel>

      {modal && (
        <DepartmentModal
          department={modal.department}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null)
            reload()
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(toDeactivate)}
        title="Deactivate department?"
        message={`"${toDeactivate?.name}" will be hidden from new assignments. This is only allowed when it has no active employees.`}
        confirmLabel="Deactivate"
        loading={busy}
        onConfirm={confirmDeactivate}
        onCancel={() => setToDeactivate(null)}
      />
    </div>
  )
}