import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { Building2, Loader2, Pencil, Plus, Power, PowerOff, Search } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import StatusBadge from '../../components/common/StatusBadge'
import TextAreaField from '../../components/forms/TextAreaField'
import TextField from '../../components/forms/TextField'
import Pagination from '../../components/tables/Pagination'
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
const selectClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30'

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
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">Create and manage the departments employees belong to.</p>
        <Button onClick={() => setModal({ department: null })}>
          <Plus size={16} /> New department
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Search departments..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-10 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value)
              setPage(1)
            }}
            className={selectClass}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 font-semibold">Active employees</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-100 ${loading && rows.length ? 'opacity-60' : ''}`}>
              {loading && rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                    <Loader2 className="mr-2 inline animate-spin" size={18} /> Loading departments...
                  </td>
                </tr>
              )}
              {error && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center">
                    <p className="text-red-600">{error}</p>
                    <Button variant="secondary" className="mt-3" onClick={reload}>
                      Try again
                    </Button>
                  </td>
                </tr>
              )}
              {!loading && !error && rows.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    <EmptyState
                      icon={Building2}
                      title="No departments found"
                      message="Try a different search or filter, or create a new department."
                    />
                  </td>
                </tr>
              )}
              {!error &&
                rows.map((department) => (
                  <tr key={department.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{department.name}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-slate-600">{department.description || '—'}</td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/admin/employees?department=${department.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {department.employee_count}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={department.is_active ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setModal({ department })}>
                          <Pencil size={14} /> Edit
                        </Button>
                        {department.is_active ? (
                          <Button variant="secondary" onClick={() => setToDeactivate(department)}>
                            <PowerOff size={14} /> Deactivate
                          </Button>
                        ) : (
                          <Button variant="secondary" onClick={() => activate(department)}>
                            <Power size={14} /> Activate
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </div>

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