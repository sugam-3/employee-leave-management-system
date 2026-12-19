import AppShell from '../components/common/AppShell'
import { adminNav } from '../routes/navConfig'

export default function AdminLayout() {
  return <AppShell navGroups={adminNav} portalName="HR administration" />
}