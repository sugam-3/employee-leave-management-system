import DetailList from '../../components/common/DetailList'
import Panel from '../../components/common/Panel'
import { useAuth } from '../../context/AuthContext'
import { formatDate } from '../../utils/formatters'
import { ROLE_LABELS } from '../../utils/roles'

export default function ProfilePage() {
  const { user } = useAuth()
  const employee = user.employee

  const personal = [
    { label: 'Full name', value: employee?.full_name },
    { label: 'Email', value: user.email },
    { label: 'Phone', value: employee?.phone },
  ]

  const employment = [
    { label: 'Employee code', value: employee?.employee_code },
    { label: 'Role', value: ROLE_LABELS[user.role] },
    { label: 'Department', value: employee?.department?.name },
    { label: 'Job title', value: employee?.job_title },
    { label: 'Reporting manager', value: employee?.manager?.full_name },
    { label: 'Hire date', value: employee ? formatDate(employee.hire_date) : null },
  ]

  return (
    <div className="max-w-3xl space-y-6">
      <p className="text-sm text-fg-2">These details are managed by HR. Contact HR if something is wrong.</p>
      <Panel title="Personal" padded={false}>
        <DetailList items={personal} />
      </Panel>
      <Panel title="Employment" padded={false}>
        <DetailList items={employment} />
      </Panel>
    </div>
  )
}