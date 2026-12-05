import {
  Building2,
  CalendarDays,
  CalendarPlus,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Flag,
  History,
  KeyRound,
  LayoutDashboard,
  Scale,
  Settings,
  Tags,
  TrendingUp,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react'

const dashboard = (base) => ({ label: 'Dashboard', to: `${base}/dashboard`, icon: LayoutDashboard })
const profile = (base) => ({ label: 'My Profile', to: `${base}/profile`, icon: UserRound })
const password = (base) => ({ label: 'Change Password', to: `${base}/change-password`, icon: KeyRound })

export const employeeNav = [
  dashboard('/employee'),
  { label: 'Apply for Leave', to: '/employee/apply-leave', icon: CalendarPlus },
  { label: 'My Applications', to: '/employee/applications', icon: FileText },
  { label: 'Leave Balance', to: '/employee/leave-balance', icon: Wallet },
  { label: 'My Calendar', to: '/employee/calendar', icon: CalendarDays },
  profile('/employee'),
  password('/employee'),
]

export const managerNav = [
  dashboard('/manager'),
  { label: 'My Team', to: '/manager/team', icon: Users },
  { label: 'Team Calendar', to: '/manager/team-calendar', icon: CalendarDays },
  { label: 'Pending Approvals', to: '/manager/pending-approvals', icon: ClipboardCheck },
  { label: 'Approval History', to: '/manager/approval-history', icon: History },
  { label: 'Apply for Leave', to: '/manager/apply-leave', icon: CalendarPlus },
  { label: 'My Applications', to: '/manager/my-applications', icon: FileText },
  { label: 'My Leave Balance', to: '/manager/leave-balance', icon: Wallet },
  profile('/manager'),
  password('/manager'),
]

export const adminNav = [
  dashboard('/admin'),
  { label: 'Reports', to: '/admin/reports', icon: TrendingUp },
  { label: 'Employees', to: '/admin/employees', icon: Users },
  { label: 'Departments', to: '/admin/departments', icon: Building2 },
  { label: 'Leave Types', to: '/admin/leave-types', icon: Tags },
  { label: 'Leave Balances', to: '/admin/leave-balances', icon: Scale },
  { label: 'All Applications', to: '/admin/applications', icon: ClipboardList },
  { label: 'Pending Approvals', to: '/admin/pending-approvals', icon: ClipboardCheck },
  { label: 'Approval History', to: '/admin/approval-history', icon: History },
  { label: 'Calendar', to: '/admin/calendar', icon: CalendarDays },
  { label: 'Holidays', to: '/admin/holidays', icon: Flag },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
  { label: 'Apply for Leave', to: '/admin/apply-leave', icon: CalendarPlus },
  { label: 'My Applications', to: '/admin/my-applications', icon: FileText },
  { label: 'My Leave Balance', to: '/admin/leave-balance', icon: Wallet },
  profile('/admin'),
  password('/admin'),
]