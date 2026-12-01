import { KeyRound, LayoutDashboard, UserRound } from 'lucide-react'

const commonLinks = (base) => [
  { label: 'Dashboard', to: `${base}/dashboard`, icon: LayoutDashboard },
  { label: 'My Profile', to: `${base}/profile`, icon: UserRound },
  { label: 'Change Password', to: `${base}/change-password`, icon: KeyRound },
]

export const employeeNav = commonLinks('/employee')
export const managerNav = commonLinks('/manager')
export const adminNav = commonLinks('/admin')