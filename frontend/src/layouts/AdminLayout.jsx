import AppShell from '../components/common/AppShell'
import { adminNav } from '../routes/navConfig'

export default function AdminLayout() {
  return <AppShell navItems={adminNav} portalName="HR Administration" />
}