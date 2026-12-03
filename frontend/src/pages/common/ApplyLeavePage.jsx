import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Info, Loader2 } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import SelectField from '../../components/forms/SelectField'
import TextAreaField from '../../components/forms/TextAreaField'
import TextField from '../../components/forms/TextField'
import { useAuth } from '../../context/AuthContext'
import useApiQuery from '../../hooks/useApiQuery'
import { listLeaveTypes, previewLeave, submitLeave } from '../../services/leaveService'
import { applyFieldErrors, getErrorMessage } from '../../utils/errors'
import { formatDays } from '../../utils/formatters'
import { leavePaths, validateAttachment } from '../../utils/leave'
import { ROLES } from '../../utils/roles'

const FIELDS = ['leave_type', 'start_date', 'end_date', 'reason', 'attachment']

// Does nothing until a type and both dates are chosen, then asks the backend to do the math.
async function fetchPreview(params) {
  if (!params.leave_type || !params.start_date || !params.end_date) return null
  return previewLeave(params)
}

function SummaryRow({ label, value, strong = false }) {
  return (
    <div className={`flex justify-between py-1.5 text-sm ${strong ? 'font-semibold text-slate-900' : 'text-slate-600'}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function PreviewPanel({ ready, loading, error, preview }) {
  return (
    <div className="h-fit rounded-2xl bg-white p-6 shadow-sm">
      <h3 className="font-semibold text-slate-900">Summary</h3>

      {!ready && (
        <p className="mt-3 text-sm text-slate-500">
          Choose a leave type and dates to see how many days this request will use.
        </p>
      )}

      {ready && loading && !preview && (
        <p className="mt-3 flex items-center text-sm text-slate-500">
          <Loader2 className="mr-2 animate-spin" size={16} /> Calculating...
        </p>
      )}

      {ready && error && (
        <div className="mt-3 flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 shrink-0" size={16} />
          <span>{error}</span>
        </div>
      )}

      {ready && !error && preview && (
        <div className={loading ? 'opacity-60' : ''}>
          <p className="mt-3 text-4xl font-bold text-primary">
            {formatDays(preview.total_days)}
            <span className="ml-2 text-base font-medium text-slate-600">
              working day{Number(preview.total_days) === 1 ? '' : 's'}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {preview.calendar_days} calendar day(s). {preview.weekly_off_days} weekly day(s) off and{' '}
            {preview.holiday_days} holiday(s) are not counted.
          </p>

          {preview.is_paid && preview.balance && (
            <dl className="mt-4 divide-y divide-slate-100 border-t border-slate-100 pt-2">
              <SummaryRow label="Allocated" value={formatDays(preview.balance.allocated_days)} />
              <SummaryRow label="Used" value={formatDays(preview.balance.used_days)} />
              <SummaryRow label="Waiting for approval" value={formatDays(preview.balance.pending_days)} />
              <SummaryRow label="Remaining" value={formatDays(preview.balance.remaining_days)} />
              <SummaryRow
                label="Left after this request"
                value={formatDays(preview.balance.available_after_request)}
                strong
              />
            </dl>
          )}
          {!preview.is_paid && (
            <p className="mt-4 text-sm text-slate-600">Unpaid leave does not use your leave balance.</p>
          )}
        </div>
      )}
    </div>
  )
}

export default function ApplyLeavePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const paths = leavePaths(user.role)
  const [submitting, setSubmitting] = useState(false)

  const { data: typeData } = useApiQuery(listLeaveTypes, { is_active: 'true', page_size: 100, ordering: 'name' })
  const leaveTypes = typeData?.results ?? []

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm({ defaultValues: { leave_type: '', start_date: '', end_date: '', reason: '' } })

  const leaveTypeId = useWatch({ control, name: 'leave_type' })
  const startDate = useWatch({ control, name: 'start_date' })
  const endDate = useWatch({ control, name: 'end_date' })
  const selectedType = leaveTypes.find((type) => String(type.id) === leaveTypeId)
  const ready = Boolean(leaveTypeId && startDate && endDate)

  const {
    data: preview,
    loading: previewLoading,
    error: previewError,
  } = useApiQuery(fetchPreview, { leave_type: leaveTypeId, start_date: startDate, end_date: endDate })

  const manager = user.employee?.manager
  const noProfile = !user.employee
  const noManager = user.role === ROLES.EMPLOYEE && Boolean(user.employee) && !manager
  const blocked = noProfile || noManager

  let reviewerText = null
  if (!blocked) {
    if (user.role === ROLES.EMPLOYEE) reviewerText = `Your request will be reviewed by ${manager.full_name}.`
    else if (user.role === ROLES.MANAGER) reviewerText = 'Your request will be reviewed by HR.'
    else reviewerText = 'Your request will be reviewed by another HR administrator.'
  }

  const onSubmit = async (values) => {
    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('leave_type', values.leave_type)
      formData.append('start_date', values.start_date)
      formData.append('end_date', values.end_date)
      formData.append('reason', values.reason.trim())
      const file = values.attachment?.[0]
      if (file) formData.append('attachment', file)

      const application = await submitLeave(formData)
      toast.success('Your leave request has been submitted.')
      navigate(`${paths.list}/${application.id}`)
    } catch (error) {
      if (!applyFieldErrors(error, setError, FIELDS)) {
        toast.error(getErrorMessage(error))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="space-y-4 rounded-2xl bg-white p-6 shadow-sm lg:col-span-2"
      >
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Apply for leave</h2>
          <p className="text-sm text-slate-500">
            Days are calculated for you. Weekly days off and public holidays are not counted, and a request
            cannot span two calendar years.
          </p>
        </div>

        {blocked && (
          <div className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            <AlertTriangle className="mt-0.5 shrink-0" size={16} />
            <span>
              {noProfile
                ? 'Your account has no employee profile yet. Please contact HR.'
                : 'You have no reporting manager assigned. Please ask HR to assign one before applying for leave.'}
            </span>
          </div>
        )}
        {reviewerText && (
          <div className="flex gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
            <Info className="mt-0.5 shrink-0" size={16} />
            <span>{reviewerText}</span>
          </div>
        )}

        <SelectField
          label="Leave type"
          required
          error={errors.leave_type?.message}
          {...register('leave_type', { required: 'Select a leave type' })}
        >
          <option value="">Select a leave type</option>
          {leaveTypes.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
              {type.is_paid ? '' : ' (unpaid)'}
            </option>
          ))}
        </SelectField>

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Start date"
            type="date"
            required
            error={errors.start_date?.message}
            {...register('start_date', { required: 'Start date is required' })}
          />
          <TextField
            label="End date"
            type="date"
            min={startDate || undefined}
            required
            error={errors.end_date?.message}
            {...register('end_date', { required: 'End date is required' })}
          />
        </div>

        <TextAreaField
          label="Reason"
          required
          error={errors.reason?.message}
          {...register('reason', {
            required: 'Please enter a reason',
            maxLength: { value: 2000, message: 'Use at most 2000 characters' },
          })}
        />

        <TextField
          label={selectedType?.requires_attachment ? 'Supporting document' : 'Supporting document (optional)'}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg"
          required={Boolean(selectedType?.requires_attachment)}
          hint="PDF, PNG or JPG, up to 5 MB."
          error={errors.attachment?.message}
          {...register('attachment', {
            validate: (files) => {
              if (selectedType?.requires_attachment && !files?.[0]) {
                return 'A supporting document is required for this leave type.'
              }
              return validateAttachment(files)
            },
          })}
        />

        <div className="flex gap-3">
          <Button type="submit" loading={submitting} disabled={blocked}>
            Submit request
          </Button>
          <Button variant="secondary" onClick={() => navigate(paths.list)} disabled={submitting}>
            Cancel
          </Button>
        </div>
      </form>

      <PreviewPanel ready={ready} loading={previewLoading} error={previewError} preview={preview} />
    </div>
  )
}