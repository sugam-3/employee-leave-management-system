import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Loader2, Pencil, Plus, Power, PowerOff, Search, Tags } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import StatusBadge from '../../components/common/StatusBadge'
import CheckboxField from '../../components/forms/CheckboxField'
import TextAreaField from '../../components/forms/TextAreaField'
import TextField from '../../components/forms/TextField'
import Pagination from '../../components/tables/Pagination'
import useApiQuery from '../../hooks/useApiQuery'
import useDebounce from '../../hooks/useDebounce'
import {
  createLeaveType,
  deactivateLeaveType,
  listLeaveTypes,
  updateLeaveType,
} from '../../services/leaveService'
import { applyFieldErrors, getErrorMessage } from '../../utils/errors'
import { formatDays } from '../../utils/formatters'

const PAGE_SIZE = 10
const selectClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30'

function LeaveTypeModal({ leaveType, onClose, onSaved }) {
  const [submitting, setSubmitting] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: leaveType?.name ?? '',
      description: leaveType?.description ?? '',
      annual_allowance: leaveType?.annual_allowance ?? '0',
      is_paid: leaveType?.is_paid ?? true,
      requires_attachment: leaveType?.requires_attachment ?? false,
    },
  })

  const onSubmit = async (values) => {
    setSubmitting(true)
    try {
      const payload = {
        name: values.name.trim(),
        description: values.description.trim(),
        annual_allowance: values.annual_allowance,
        is_paid: values.is_paid,
        requires_attachment: values.requires_attachment,
      }
      if (leaveType) {
        await updateLeaveType(leaveType.id, payload)
        toast.success('Leave type updated.')
      } else {
        await createLeaveType(payload)
        toast.success('Leave type created.')
      }
      onSaved()
    } catch (error) {
      if (!applyFieldErrors(error, setError, ['name', 'description', 'annual_allowance'])) {
        toast.error(getErrorMessage(error))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open title={leaveType ? 'Edit leave type' : 'New leave type'} onClose={onClose} size="lg">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <TextField
          label="Name"
          required
          error={errors.name?.message}
          {...register('name', { required: 'Name is required', maxLength: { value: 100, message: 'Use at most 100 characters' } })}
        />
        <TextAreaField label="Description" error={errors.description?.message} {...register('description')} />
        <TextField
          label="Yearly allowance (days)"
          type="number"
          step="0.5"
          min="0"
          max="366"
          required
          hint="Used when HR allocates balances. Changing it does not change balances that were already allocated."
          error={errors.annual_allowance?.message}
          {...register('annual_allowance', {
            required: 'Allowance is required',
            min: { value: 0, message: 'Cannot be negative' },
            max: { value: 366, message: 'Cannot be more than 366' },
          })}
        />
        <CheckboxField
          label="Paid leave"
          hint="Paid leave needs enough balance. Unpaid leave can be taken without a balance."
          {...register('is_paid')}
        />
        <CheckboxField
          label="Supporting document required"
          hint="Employees must attach a document (for example a medical certificate)."
          {...register('requires_attachment')}
        />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {leaveType ? 'Save changes' : 'Create leave type'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function LeaveTypesPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState(null) // null = closed, { leaveType } = open (null leaveType = create)
  const [toDeactivate, setToDeactivate] = useState(null)
  const [busy, setBusy] = useState(false)
  const debouncedSearch = useDebounce(search)

  const { data, loading, error, reload } = useApiQuery(listLeaveTypes, {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch,
    is_active: status,
    ordering: 'name',
  })
  const rows = data?.results ?? []
  const count = data?.count ?? 0

  const refreshAfterChange = () => {
    if (rows.length === 1 && page > 1 && status !== '') setPage(page - 1)
    else reload()
  }

  const confirmDeactivate = async () => {
    setBusy(true)
    try {
      await deactivateLeaveType(toDeactivate.id)
      toast.success(`${toDeactivate.name} has been deactivated.`)
      refreshAfterChange()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
      setToDeactivate(null)
    }
  }

  const activate = async (leaveType) => {
    try {
      await updateLeaveType(leaveType.id, { is_active: true })
      toast.success(`${leaveType.name} is active again.`)
      refreshAfterChange()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">The kinds of leave employees can apply for.</p>
        <Button onClick={() => setModal({ leaveType: null })}>
          <Plus size={16} /> New leave type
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
              placeholder="Search leave types..."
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
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Yearly allowance</th>
                <th className="px-4 py-3 font-semibold">Pay</th>
                <th className="px-4 py-3 font-semibold">Document</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-100 ${loading && rows.length ? 'opacity-60' : ''}`}>
              {loading && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    <Loader2 className="mr-2 inline animate-spin" size={18} /> Loading leave types...
                  </td>
                </tr>
              )}
              {error && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <p className="text-red-600">{error}</p>
                    <Button variant="secondary" className="mt-3" onClick={reload}>
                      Try again
                    </Button>
                  </td>
                </tr>
              )}
              {!loading && !error && rows.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <EmptyState icon={Tags} title="No leave types found" message="Try a different search, or create a leave type." />
                  </td>
                </tr>
              )}
              {!error &&
                rows.map((leaveType) => (
                  <tr key={leaveType.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{leaveType.name}</p>
                      {leaveType.description && (
                        <p className="max-w-xs truncate text-xs text-slate-500">{leaveType.description}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{formatDays(leaveType.annual_allowance)} days</td>
                    <td className="px-4 py-3 text-slate-700">{leaveType.is_paid ? 'Paid' : 'Unpaid'}</td>
                    <td className="px-4 py-3 text-slate-700">{leaveType.requires_attachment ? 'Required' : 'Optional'}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={leaveType.is_active ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setModal({ leaveType })}>
                          <Pencil size={14} /> Edit
                        </Button>
                        {leaveType.is_active ? (
                          <Button variant="secondary" onClick={() => setToDeactivate(leaveType)}>
                            <PowerOff size={14} /> Deactivate
                          </Button>
                        ) : (
                          <Button variant="secondary" onClick={() => activate(leaveType)}>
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
        <LeaveTypeModal
          leaveType={modal.leaveType}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null)
            reload()
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(toDeactivate)}
        title="Deactivate leave type?"
        message={`"${toDeactivate?.name}" will no longer be offered for new requests. Existing applications and balances are kept.`}
        confirmLabel="Deactivate"
        loading={busy}
        onConfirm={confirmDeactivate}
        onCancel={() => setToDeactivate(null)}
      />
    </div>
  )
}