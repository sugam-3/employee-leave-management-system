import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import TextField from '../../components/forms/TextField'
import { changePassword } from '../../services/authService'
import { getErrorMessage } from '../../utils/errors'

export default function ChangePasswordPage() {
  const [submitting, setSubmitting] = useState(false)
  const {
    register,
    handleSubmit,
    getValues,
    reset,
    formState: { errors },
  } = useForm({ defaultValues: { old_password: '', new_password: '', confirm_password: '' } })

  const onSubmit = async (values) => {
    setSubmitting(true)
    try {
      await changePassword(values)
      toast.success('Your password has been changed.')
      reset()
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-lg rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Change your password</h2>
      <p className="mb-6 mt-1 text-sm text-slate-500">
        Other devices will be signed out when you change it.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <TextField
          label="Current password"
          type="password"
          autoComplete="current-password"
          required
          error={errors.old_password?.message}
          {...register('old_password', { required: 'Current password is required' })}
        />
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          hint="At least 8 characters; not too common or all numbers."
          error={errors.new_password?.message}
          {...register('new_password', {
            required: 'New password is required',
            minLength: { value: 8, message: 'Use at least 8 characters' },
          })}
        />
        <TextField
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          required
          error={errors.confirm_password?.message}
          {...register('confirm_password', {
            required: 'Please confirm your new password',
            validate: (value) => value === getValues('new_password') || 'Passwords do not match',
          })}
        />
        <div className="flex gap-3">
          <Button type="submit" loading={submitting}>
            Update password
          </Button>
          <Button variant="secondary" onClick={() => reset()} disabled={submitting}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  )
}