import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import Panel from '../../components/common/Panel'
import { ErrorBlock, LoadingBlock } from '../../components/common/QueryStates'
import CheckboxField from '../../components/forms/CheckboxField'
import useApiQuery from '../../hooks/useApiQuery'
import { getOrganizationSettings, updateOrganizationSettings } from '../../services/leaveService'
import { getErrorMessage } from '../../utils/errors'
import { formatDateTime } from '../../utils/formatters'
import { WEEKDAYS } from '../../utils/weekdays'

export default function SettingsPage() {
  const { data, loading, error, reload } = useApiQuery(getOrganizationSettings, {})
  const [saving, setSaving] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: { working_days: [] },
    // Fills the checkboxes as soon as the saved settings arrive
    values: data ? { working_days: data.working_days.map(String) } : undefined,
  })

  const onSubmit = async (values) => {
    setSaving(true)
    try {
      await updateOrganizationSettings({ working_days: values.working_days.map(Number) })
      toast.success('Working days saved.')
      reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (!data && loading) return <LoadingBlock label="Loading..." className="py-20" />

  if (!data && error) {
    return (
      <Panel padded={false} className="max-w-xl">
        <ErrorBlock message={error} onRetry={reload} />
      </Panel>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="max-w-xl">
      <Panel
        title="Working days"
        description="Only these days count as leave days. The days you leave unchecked are weekly days off, and they are never deducted from a leave balance. Public holidays are managed separately."
      >
        <div className="space-y-3">
          {WEEKDAYS.map((day) => (
            <CheckboxField
              key={day.value}
              id={`weekday-${day.value}`}
              label={day.label}
              value={String(day.value)}
              {...register('working_days', {
                validate: (selected) => (selected && selected.length > 0) || 'Select at least one working day',
              })}
            />
          ))}
        </div>
        {errors.working_days && <p className="mt-2 text-[13px] text-danger-fg">{errors.working_days.message}</p>}

        <p className="mt-4 text-xs text-fg-2">
          This applies to new calculations. Leave that was already approved keeps the days it was approved with. Last
          updated {formatDateTime(data?.updated_at)}.
        </p>

        <div className="mt-6">
          <Button type="submit" loading={saving}>
            Save working days
          </Button>
        </div>
      </Panel>
    </form>
  )
}