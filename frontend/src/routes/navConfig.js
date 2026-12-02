import { Building2, KeyRound, LayoutDashboard, UserRound, Users } from 'lucide-react'

const dashboard = (base) => ({ label: 'Dashboard', to: `${base}/dashboard`, icon: LayoutDashboard })
const profile = (base) => ({ label: 'My Profile', to: `${base}/profile`, icon: UserRound })
const password = (base) => ({ label: 'Change Password', to: `${base}/change-password`, icon: KeyRound })

export const employeeNav = [dashboard('/employee'), profile('/employee'), password('/employee')]

export const managerNav = [
  dashboard('/manager'),
  { label: 'My Team', to: '/manager/team', icon: Users },
  profile('/manager'),
  password('/manager'),
]

export const adminNav = [
  dashboard('/admin'),
  { label: 'Employees', to: '/admin/employees', icon: Users },
  { label: 'Departments', to: '/admin/departments', icon: Building2 },
  profile('/admin'),
  password('/admin'),
]