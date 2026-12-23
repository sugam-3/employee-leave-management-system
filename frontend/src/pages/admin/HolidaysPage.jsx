import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Flag, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import Notice from '../../components/common/Notice'
import Panel from '../../components/common/Panel'
import { ErrorBlock, LoadingBlock } from '../../components/common/QueryStates'
import { filterControlClass } from '../../components/forms/controlStyles'
import TextAreaField from '../../components/forms/TextAreaField'
import TextField from '../../components/forms/TextField'
import Pagination from '../../components/tables/Pagination'
import { ResponsiveTable, TableCell, TableRow, TableStateRow } from '../../components/tables/ResponsiveTable'
import useApiQuery from '../../hooks/useApiQuery'
import { createHoliday, deleteHoliday, listHolidays, updateHoliday } from '../../services/calendarService'
import { CURRENT_VIEW } from '../../utils/calendar'
import { applyFieldErrors, getErrorMessage } from '../../utils/errors'
import { formatDateWithWeekday } from '../../utils/formatters'

const PAGE_SIZE = 12
const YEARS = [CURRENT_VIEW.year - 1, CURRENT_VIEW.year, CURRENT_VIEW.year + 1, CURRENT_VIEW.year + 2]
const COLUMNS = [
  { label: 'Date' },
  { label: 'Holiday' },
  { label: 'Description' },
  { label: 'Actions', align: 'right' },
]

function HolidayModal({ holiday, defaultYear, onClose, onSaved }) {
  const [submitting, setSubmitting] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: holiday?.name ?? '',
      date: holiday?.date ?? `${defaultYear}-01-01`,
      description: holiday?.description ?? '',
    },
  })

  const onSubmit = async (values) => {
    setSubmitting(true)
    try {
      const payload = { name: values.name.trim(), date: values.date, description: values.description.trim() }
      if (holiday) {
        await updateHoliday(holiday.id, payload)
        toast.success('Holiday updated.')
      } else {
        await createHoliday(payload)
        toast.success('Holiday added.')
      }
      onSaved()
    } catch (error) {
      if (!applyFieldErrors(error, setError, ['name', 'date', 'description'])) {
        toast.error(getErrorMessage(error))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open title={holiday ? 'Edit holiday' : 'Add holiday'} onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <TextField
          label="Name"
          required
          error={errors.name?.message}
          {...register('name', { required: 'Name is required', maxLength: { value: 150, message: 'Use at most 150 characters' } })}
        />
        <TextField
          label="Date"
          type="date"
          required
          error={errors.date?.message}
          {...register('date', { required: 'Date is required' })}
        />
        <TextAreaField label="Description" error={errors.description?.message} {...register('description')} />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {holiday ? 'Save changes' : 'Add holiday'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function HolidaysPage() {
  const [year, setYear] = useState(CURRENT_VIEW.year)
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState(null) // null = closed, { holiday } = open (null holiday = add)
  const [toDelete, setToDelete] = useState(null)
  const [busy, setBusy] = useState(false)

  const { data, loading, error, reload } = useApiQuery(listHolidays, {
    page,
    page_size: PAGE_SIZE,
    year,
    ordering: 'date',
  })
  const rows = data?.results ?? []
  const count = data?.count ?? 0

  const confirmDelete = async () => {
    setBusy(true)
    try {
      await deleteHoliday(toDelete.id)
      toast.success(`${toDelete.name} was deleted.`)
      if (rows.length === 1 && page > 1) setPage(page - 1)
      else reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
      setToDelete(null)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[13.5px] text-fg-2">
          <label htmlFor="holiday-year">Year</label>
          <select
            id="holiday-year"
            value={year}
            onChange={(event) => {
              setYear(Number(event.target.value))
              setPage(1)
            }}
            className={filterControlClass}
          >
            {YEARS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
        <Button onClick={() => setModal({ holiday: null })}>
          <Plus size={16} aria-hidden="true" /> Add holiday
        </Button>
      </div>

      <Notice>
        Holidays are not counted as leave days. They only affect <strong>new</strong> leave requests: a request that was
        already submitted keeps the number of days it had. If a holiday is added inside a pending request, the employee
        can cancel it and submit it again.
      </Notice>

      <Panel padded={false} className="overflow-hidden">
        <ResponsiveTable columns={COLUMNS} busy={loading && rows.length > 0}>
          {loading && rows.length === 0 && (
            <TableStateRow colSpan={COLUMNS.length}>
              <LoadingBlock label="Loading holidays..." className="py-12" />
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
                icon={Flag}
                title={`No holidays in ${year}`}
                message="Add the public holidays your organization observes."
              />
            </TableStateRow>
          )}
          {!error &&
            rows.map((holiday) => (
              <TableRow key={holiday.id}>
                <TableCell label="Date" wide>
                  {formatDateWithWeekday(holiday.date)}
                </TableCell>
                <TableCell label="Holiday" wide>
                  <span className="font-medium">{holiday.name}</span>
                </TableCell>
                <TableCell label="Description" wide className="text-fg-2 md:max-w-xs">
                  <span className="line-clamp-2">{holiday.description || '—'}</span>
                </TableCell>
                <TableCell wide align="right">
                  <div className="flex flex-wrap gap-2 md:justify-end">
                    <Button variant="secondary" size="sm" onClick={() => setModal({ holiday })}>
                      <Pencil size={14} aria-hidden="true" /> Edit
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setToDelete(holiday)}>
                      <Trash2 size={14} aria-hidden="true" /> Delete
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
        </ResponsiveTable>

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </Panel>

      {modal && (
        <HolidayModal
          holiday={modal.holiday}
          defaultYear={year}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null)
            reload()
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete holiday?"
        message={`"${toDelete?.name}" will no longer be treated as a holiday for new leave requests. Requests already submitted keep their day counts.`}
        confirmLabel="Delete"
        loading={busy}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}