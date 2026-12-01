import AppShell from '../components/common/AppShell'
import { employeeNav } from '../routes/navConfig'

export default function EmployeeLayout() {
  return <AppShell navItems={employeeNav} portalName="Employee Portal" />
}