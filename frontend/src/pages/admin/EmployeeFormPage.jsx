import { useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Copy, RefreshCw, UserCheck, UserX } from 'lucide-react'
import { toast } from 'react-toastify'
import Button from '../../components/common/Button'
import { buttonClass } from '../../components/common/buttonStyles'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import Notice from '../../components/common/Notice'
import Panel from '../../components/common/Panel'
import { LoadingBlock } from '../../components/common/QueryStates'
import StatusBadge from '../../components/common/StatusBadge'
import SelectField from '../../components/forms/SelectField'
import TextField from '../../components/forms/TextField'
import { useAuth } from '../../context/AuthContext'
import useApiQuery from '../../hooks/useApiQuery'
import { listDepartments } from '../../services/departmentService'
import {
  createEmployee,
  deactivateEmployee,
  getEmployee,
  listEmployees,
  updateEmployee,
} from '../../services/employeeService'
import { applyFieldErrors, getErrorMessage } from '../../utils/errors'
import { ROLE_LABELS } from '../../utils/roles'

const EMPTY = {
  email: '',
  password: '',
  role: 'EMPLOYEE',
  employee_code: '',
  full_name: '',
  phone: '',
  department: '',
  job_title: '',
  hire_date: '',
  manager: '',
}

const FORM_FIELDS = [
  'email', 'password', 'role', 'employee_code', 'full_name', 'phone', 'department', 'job_title', 'hire_date', 'manager',
]

function toFormValues(employee) {
  return {
    email: employee.email,
    password: '',
    role: employee.role,
    employee_code: employee.employee_code,
    full_name: employee.full_name,
    phone: employee.phone || '',
    department: String(employee.department.id),
    job_title: employee.job_title,
    hire_date: employee.hire_date,
    manager: employee.manager ? String(employee.manager.id) : '',
  }
}

// Everything this page needs from the server, loaded together
async function loadFormData({ id }) {
  const [departmentData, managerData, employee] = await Promise.all([
    listDepartments({ page_size: 100, ordering: 'name' }),
    listEmployees({ role: 'MANAGER', is_active: 'true', page_size: 100, ordering: 'full_name' }),
    id ? getEmployee(id) : Promise.resolve(null),
  ])
  return { departments: departmentData.results, managers: managerData.results, employee }
}

// Uses the browser's secure random generator; no look-alike characters (0/O, 1/l/I)
function generatePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%'
  const bytes = new Uint32Array(14)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (value) => chars[value % chars.length]).join('')
}

export default function EmployeeFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()

  const { data, loading, error: loadError, reload } = useApiQuery(loadFormData, { id })
  const employee = data?.employee ?? null

  const [submitting, setSubmitting] = useState(false)
  const [statusBusy, setStatusBusy] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    control,
    formState: { errors },
  } = useForm({ defaultValues: EMPTY })

  const watchedRole = useWatch({ control, name: 'role' })
  const passwordValue = useWatch({ control, name: 'password' })

  const isSelf = isEdit && employee && currentUser.employee?.id === employee.id
  const role = isSelf ? employee.role : watchedRole

  // Fill the form AFTER it is on screen, so the dropdown options already exist.
  // Runs again after every reload, so the form always shows what the server saved.
  useEffect(() => {
    if (employee) reset(toFormValues(employee))
  }, [employee, reset])

  const departmentOptions = useMemo(
    () => (data?.departments ?? []).filter((d) => d.is_active || d.id === employee?.department.id),
    [data, employee],
  )

  const managerOptions = useMemo(() => {
    const options = (data?.managers ?? []).map((m) => ({ id: m.id, label: m.full_name }))
    const current = employee?.manager
    if (current && !options.some((o) => o.id === current.id)) {
      options.push({ id: current.id, label: `${current.full_name} (inactive)` })
    }
    return options
  }, [data, employee])

  const onSubmit = async (values) => {
    setSubmitting(true)
    try {
      const effectiveRole = isSelf ? employee.role : values.role
      const payload = {
        email: values.email.trim(),
        role: effectiveRole,
        employee_code: values.employee_code.trim(),
        full_name: values.full_name.trim(),
        phone: values.phone.trim(),
        department: Number(values.department),
        job_title: values.job_title.trim(),
        hire_date: values.hire_date,
        manager: effectiveRole === 'EMPLOYEE' && values.manager ? Number(values.manager) : null,
      }

      if (isEdit) {
        await updateEmployee(id, payload)
        toast.success('Employee updated.')
        reload()
      } else {
        await createEmployee({ ...payload, password: values.password })
        toast.success('Employee created.')
        navigate('/admin/employees')
      }
    } catch (error) {
      if (!applyFieldErrors(error, setError, FORM_FIELDS)) {
        toast.error(getErrorMessage(error))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeactivate = async () => {
    setStatusBusy(true)
    try {
      await deactivateEmployee(id)
      toast.success('Employee deactivated.')
      reload()
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setStatusBusy(false)
      setConfirmOpen(false)
    }
  }

  const handleReactivate = async () => {
    setStatusBusy(true)
    try {
      await updateEmployee(id, { is_active: true })
      toast.success('Employee reactivated.')
      reload()
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setStatusBusy(false)
    }
  }

  const generate = () => {
    setValue('password', generatePassword(), { shouldValidate: true })
  }

  const copyPassword = async () => {
    try {
      await navigator.clipboard.writeText(passwordValue)
      toast.success('Password copied.')
    } catch {
      toast.error('Could not copy. Select the text and copy it manually.')
    }
  }

  if (!data && loading) return <LoadingBlock label="Loading..." className="py-20" />

  if (!data && loadError) {
    return (
      <Panel padded={false}>
        <EmptyState title="Could not open this page" message={loadError}>
          <Link to="/admin/employees" className={buttonClass({ variant: 'secondary' })}>
            Back to employees
          </Link>
        </EmptyState>
      </Panel>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/admin/employees" className="mb-4 inline-flex items-center gap-1 text-[13px] text-fg-2 hover:text-fg">
        <ArrowLeft size={15} aria-hidden="true" /> Back to employees
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-fg">{isEdit ? employee.full_name : 'Add a new employee'}</h2>
          <p className="text-sm text-fg-2">
            {isEdit
              ? `${employee.employee_code} · ${employee.email}`
              : 'Creates the login account and the work profile together.'}
          </p>
        </div>
        {isEdit && (
          <div className="flex items-center gap-3">
            <StatusBadge status={employee.is_active ? 'ACTIVE' : 'INACTIVE'} />
            {!isSelf &&
              (employee.is_active ? (
                <Button variant="danger" onClick={() => setConfirmOpen(true)}>
                  <UserX size={16} aria-hidden="true" /> Deactivate
                </Button>
              ) : (
                <Button variant="secondary" onClick={handleReactivate} loading={statusBusy}>
                  <UserCheck size={16} aria-hidden="true" /> Reactivate
                </Button>
              ))}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
        <Panel title="Account" description="How this person signs in, and what they are allowed to do.">
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              label="Email"
              type="email"
              autoComplete="off"
              required
              error={errors.email?.message}
              {...register('email', {
                required: 'Email is required',
                pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email address' },
              })}
            />

            <SelectField
              label="Role"
              required
              disabled={isSelf}
              hint={isSelf ? 'You cannot change your own role.' : undefined}
              error={errors.role?.message}
              {...register('role', {
                required: 'Role is required',
                onChange: (event) => {
                  if (event.target.value !== 'EMPLOYEE') setValue('manager', '')
                },
              })}
            >
              {Object.entries(ROLE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </SelectField>

            {!isEdit && (
              <div className="flex items-start gap-2 md:col-span-2">
                <TextField
                  className="flex-1"
                  label="Initial password"
                  type="text"
                  autoComplete="off"
                  required
                  hint="Share this with the employee securely. They can change it after signing in."
                  error={errors.password?.message}
                  {...register('password', {
                    required: 'A password is required',
                    minLength: { value: 8, message: 'Use at least 8 characters' },
                  })}
                />
                <div className="mt-6 flex gap-2">
                  <Button variant="secondary" onClick={generate}>
                    <RefreshCw size={14} aria-hidden="true" /> Generate
                  </Button>
                  <Button variant="secondary" onClick={copyPassword} disabled={!passwordValue}>
                    <Copy size={14} aria-hidden="true" /> Copy
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Panel>

        <Panel title="Work profile">
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              label="Employee code"
              required
              hint="For example EMP015. Must be unique."
              error={errors.employee_code?.message}
              {...register('employee_code', {
                required: 'Employee code is required',
                pattern: { value: /^[A-Za-z0-9-]{2,20}$/, message: 'Use 2-20 letters, numbers or hyphens' },
              })}
            />
            <TextField
              label="Full name"
              required
              error={errors.full_name?.message}
              {...register('full_name', { required: 'Full name is required' })}
            />
            <TextField
              label="Phone"
              type="tel"
              error={errors.phone?.message}
              {...register('phone', {
                pattern: { value: /^[0-9+()\-\s]{6,20}$/, message: 'Enter a valid phone number' },
              })}
            />
            <TextField
              label="Job title"
              required
              error={errors.job_title?.message}
              {...register('job_title', { required: 'Job title is required' })}
            />

            <SelectField
              label="Department"
              required
              error={errors.department?.message}
              {...register('department', { required: 'Select a department' })}
            >
              <option value="">Select a department</option>
              {departmentOptions.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                  {department.is_active ? '' : ' (inactive)'}
                </option>
              ))}
            </SelectField>

            <TextField
              label="Hire date"
              type="date"
              required
              error={errors.hire_date?.message}
              {...register('hire_date', { required: 'Hire date is required' })}
            />
          </div>
        </Panel>

        <Panel title="Reporting">
          {role === 'EMPLOYEE' ? (
            <SelectField
              label="Reporting manager"
              hint="Leave requests go to this manager. Employees cannot apply for leave until one is assigned."
              error={errors.manager?.message}
              {...register('manager')}
            >
              <option value="">No manager assigned</option>
              {managerOptions.map((manager) => (
                <option key={manager.id} value={manager.id}>
                  {manager.label}
                </option>
              ))}
            </SelectField>
          ) : (
            <Notice>
              Managers and HR administrators do not have a reporting manager. Their leave requests are reviewed by HR.
            </Notice>
          )}
        </Panel>

        <div className="flex gap-3">
          <Button type="submit" loading={submitting}>
            {isEdit ? 'Save changes' : 'Create employee'}
          </Button>
          <Button variant="secondary" onClick={() => navigate('/admin/employees')} disabled={submitting}>
            {isEdit ? 'Back' : 'Cancel'}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        title="Deactivate employee?"
        message={`${employee?.full_name} will no longer be able to sign in, and will be signed out everywhere. Their leave history is kept.`}
        confirmLabel="Deactivate"
        loading={statusBusy}
        onConfirm={handleDeactivate}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}