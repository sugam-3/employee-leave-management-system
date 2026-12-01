import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import TextField from '../../components/forms/TextField'
import { resetPassword } from '../../services/authService'
import { getErrorMessage } from '../../utils/errors'

export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm({ defaultValues: { new_password: '', confirm_password: '' } })

  const onSubmit = async (values) => {
    setSubmitting(true)
    try {
      await resetPassword({ token, ...values })
      toast.success('Password reset. Please sign in with your new password.')
      navigate('/login', { replace: true })
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  if (!token) {
    return (
      <div className="text-center">
        <h1 className="text-xl font-bold text-slate-900">Invalid reset link</h1>
        <p className="mt-2 text-sm text-slate-500">
          This link is incomplete. Please request a new password reset email.
        </p>
        <Link to="/forgot-password" className="mt-6 inline-block text-sm font-medium text-primary hover:underline">
          Request a new link
        </Link>
      </div>
    )
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">Choose a new password</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">
        Use at least 8 characters. Avoid common or all-numeric passwords.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          required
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
            required: 'Please confirm your password',
            validate: (value) => value === getValues('new_password') || 'Passwords do not match',
          })}
        />
        <Button type="submit" loading={submitting} className="w-full">
          Reset password
        </Button>
      </form>
    </>
  )
}