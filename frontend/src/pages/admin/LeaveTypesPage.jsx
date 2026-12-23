import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Pencil, Plus, Power, PowerOff, Tags } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import PageToolbar from '../../components/common/PageToolbar'
import Panel from '../../components/common/Panel'
import { ErrorBlock, LoadingBlock } from '../../components/common/QueryStates'
import StatusBadge from '../../components/common/StatusBadge'
import CheckboxField from '../../components/forms/CheckboxField'
import { FilterBar, FilterSelect, SearchInput } from '../../components/forms/FilterControls'
import TextAreaField from '../../components/forms/TextAreaField'
import TextField from '../../components/forms/TextField'
import Pagination from '../../components/tables/Pagination'
import { ResponsiveTable, TableCell, TableRow, TableStateRow } from '../../components/tables/ResponsiveTable'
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
const COLUMNS = [
  { label: 'Name' },
  { label: 'Yearly allowance' },
  { label: 'Pay' },
  { label: 'Document' },
  { label: 'Status' },
  { label: 'Actions', align: 'right' },
]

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
    <div>
      <PageToolbar description="The kinds of leave employees can apply for.">
        <Button onClick={() => setModal({ leaveType: null })}>
          <Plus size={16} aria-hidden="true" /> New leave type
        </Button>
      </PageToolbar>

      <Panel padded={false} className="overflow-hidden">
        <FilterBar>
          <SearchInput
            className="w-full lg:max-w-sm"
            placeholder="Search leave types..."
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
              <LoadingBlock label="Loading leave types..." className="py-12" />
            </TableStateRow>
          )}
          {error && (
            <TableStateRow colSpan={COLUMNS.length}>
              <ErrorBlock message={error} onRetry={reload} />
            </TableStateRow>
          )}
          {!loading && !error && rows.length === 0 && (
            <TableStateRow colSpan={COLUMNS.length}>
              <EmptyState icon={Tags} title="No leave types found" message="Try a different search, or create a leave type." />
            </TableStateRow>
          )}
          {!error &&
            rows.map((leaveType) => (
              <TableRow key={leaveType.id}>
                <TableCell label="Name" wide>
                  <p className="font-medium">{leaveType.name}</p>
                  {leaveType.description && (
                    <p className="text-xs text-fg-2 md:max-w-xs md:truncate">{leaveType.description}</p>
                  )}
                </TableCell>
                <TableCell label="Yearly allowance">{formatDays(leaveType.annual_allowance)} days</TableCell>
                <TableCell label="Pay">{leaveType.is_paid ? 'Paid' : 'Unpaid'}</TableCell>
                <TableCell label="Document">{leaveType.requires_attachment ? 'Required' : 'Optional'}</TableCell>
                <TableCell label="Status">
                  <StatusBadge status={leaveType.is_active ? 'ACTIVE' : 'INACTIVE'} />
                </TableCell>
                <TableCell wide align="right">
                  <div className="flex flex-wrap gap-2 md:justify-end">
                    <Button variant="secondary" size="sm" onClick={() => setModal({ leaveType })}>
                      <Pencil size={14} aria-hidden="true" /> Edit
                    </Button>
                    {leaveType.is_active ? (
                      <Button variant="secondary" size="sm" onClick={() => setToDeactivate(leaveType)}>
                        <PowerOff size={14} aria-hidden="true" /> Deactivate
                      </Button>
                    ) : (
                      <Button variant="secondary" size="sm" onClick={() => activate(leaveType)}>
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