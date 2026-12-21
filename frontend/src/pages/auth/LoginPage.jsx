import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { toast } from 'react-toastify'
import AuthHeading from '../../components/common/AuthHeading'
import Button from '../../components/common/Button'
import TextField from '../../components/forms/TextField'
import { useAuth } from '../../context/AuthContext'
import { getErrorMessage } from '../../utils/errors'

export default function LoginPage() {
  const { login } = useAuth()
  const [submitting, setSubmitting] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { email: '', password: '' } })

  const onSubmit = async (values) => {
    setSubmitting(true)
    try {
      await login(values.email.trim(), values.password)
      // PublicOnlyRoute notices the logged-in user and redirects to the right dashboard
    } catch (error) {
      toast.error(getErrorMessage(error, 'Unable to sign in.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <AuthHeading title="Sign in" description="Use the account created for you by HR." />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <TextField
          label="Email"
          type="email"
          autoComplete="username"
          required
          error={errors.email?.message}
          {...register('email', {
            required: 'Email is required',
            pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email address' },
          })}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          error={errors.password?.message}
          {...register('password', { required: 'Password is required' })}
        />
        <Button type="submit" size="lg" loading={submitting} className="w-full">
          {submitting ? 'Signing in...' : 'Sign in'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm">
        <Link to="/forgot-password" className="font-medium text-accent-ink underline-offset-2 hover:underline">
          Forgot your password?
        </Link>
      </p>
    </>
  )
}