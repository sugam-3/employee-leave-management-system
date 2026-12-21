import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { toast } from 'react-toastify'
import AuthHeading from '../../components/common/AuthHeading'
import Button from '../../components/common/Button'
import TextField from '../../components/forms/TextField'
import { forgotPassword } from '../../services/authService'
import { getErrorMessage } from '../../utils/errors'

const LINK = 'font-medium text-accent-ink underline-offset-2 hover:underline'

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { email: '' } })

  const onSubmit = async ({ email }) => {
    setSubmitting(true)
    try {
      await forgotPassword(email.trim())
      setSent(true)
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  if (sent) {
    return (
      <div className="text-center">
        <span className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface-subtle text-fg-2">
          <MailCheck size={20} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <h1 className="text-[1.5rem] font-semibold leading-tight text-fg">Check your email</h1>
        <p className="mt-2 text-sm text-fg-2">
          If an account with that email exists, we have sent a link to reset your password. The link works once and
          expires soon.
        </p>
        <p className="mt-6 text-sm">
          <Link to="/login" className={LINK}>
            Back to sign in
          </Link>
        </p>
      </div>
    )
  }

  return (
    <>
      <AuthHeading title="Forgot password" description="Enter your work email and we will send you a reset link." />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          required
          error={errors.email?.message}
          {...register('email', {
            required: 'Email is required',
            pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email address' },
          })}
        />
        <Button type="submit" size="lg" loading={submitting} className="w-full">
          Send reset link
        </Button>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className={LINK}>
          Back to sign in
        </Link>
      </p>
    </>
  )
}