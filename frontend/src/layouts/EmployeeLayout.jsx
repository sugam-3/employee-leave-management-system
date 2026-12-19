import AppShell from '../components/common/AppShell'
import { employeeNav } from '../routes/navConfig'

export default function EmployeeLayout() {
  return <AppShell navGroups={employeeNav} portalName="Employee portal" />
}