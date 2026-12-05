import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Flag, Info, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import Modal from '../../components/common/Modal'
import TextAreaField from '../../components/forms/TextAreaField'
import TextField from '../../components/forms/TextField'
import Pagination from '../../components/tables/Pagination'
import useApiQuery from '../../hooks/useApiQuery'
import { createHoliday, deleteHoliday, listHolidays, updateHoliday } from '../../services/calendarService'
import { CURRENT_VIEW } from '../../utils/calendar'
import { applyFieldErrors, getErrorMessage } from '../../utils/errors'
import { formatDateWithWeekday } from '../../utils/formatters'

const PAGE_SIZE = 12
const YEARS = [CURRENT_VIEW.year - 1, CURRENT_VIEW.year, CURRENT_VIEW.year + 1, CURRENT_VIEW.year + 2]
const selectClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30'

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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <label htmlFor="holiday-year">Year</label>
          <select
            id="holiday-year"
            value={year}
            onChange={(event) => {
              setYear(Number(event.target.value))
              setPage(1)
            }}
            className={selectClass}
          >
            {YEARS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
        <Button onClick={() => setModal({ holiday: null })}>
          <Plus size={16} /> Add holiday
        </Button>
      </div>

      <div className="flex gap-2 rounded-2xl bg-blue-50 p-4 text-sm text-blue-800">
        <Info className="mt-0.5 shrink-0" size={16} />
        <span>
          Holidays are not counted as leave days. They only affect <strong>new</strong> leave requests: a request that
          was already submitted keeps the number of days it had. If a holiday is added inside a pending request, the
          employee can cancel it and submit it again.
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Holiday</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-100 ${loading && rows.length ? 'opacity-60' : ''}`}>
              {loading && rows.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                    <Loader2 className="mr-2 inline animate-spin" size={18} /> Loading holidays...
                  </td>
                </tr>
              )}
              {error && (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center">
                    <p className="text-red-600">{error}</p>
                    <Button variant="secondary" className="mt-3" onClick={reload}>
                      Try again
                    </Button>
                  </td>
                </tr>
              )}
              {!loading && !error && rows.length === 0 && (
                <tr>
                  <td colSpan={4}>
                    <EmptyState icon={Flag} title={`No holidays in ${year}`} message="Add the public holidays your organization observes." />
                  </td>
                </tr>
              )}
              {!error &&
                rows.map((holiday) => (
                  <tr key={holiday.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-700">{formatDateWithWeekday(holiday.date)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{holiday.name}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-slate-600">{holiday.description || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setModal({ holiday })}>
                          <Pencil size={14} /> Edit
                        </Button>
                        <Button variant="secondary" onClick={() => setToDelete(holiday)}>
                          <Trash2 size={14} /> Delete
                        </Button>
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