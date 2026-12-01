import AppShell from '../components/common/AppShell'
import { managerNav } from '../routes/navConfig'

export default function ManagerLayout() {
  return <AppShell navItems={managerNav} portalName="Manager Portal" />
}