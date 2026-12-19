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

// Navigation is grouped, so a long menu stays readable. A group with label: null has no heading.
const dashboard = (base) => ({ label: 'Dashboard', to: `${base}/dashboard`, icon: LayoutDashboard })
const profile = (base) => ({ label: 'My profile', to: `${base}/profile`, icon: UserRound })
const password = (base) => ({ label: 'Change password', to: `${base}/change-password`, icon: KeyRound })

export const employeeNav = [
  { label: null, items: [dashboard('/employee')] },
  {
    label: 'Leave',
    items: [
      { label: 'Apply for leave', to: '/employee/apply-leave', icon: CalendarPlus },
      { label: 'My applications', to: '/employee/applications', icon: FileText },
      { label: 'Leave balance', to: '/employee/leave-balance', icon: Wallet },
      { label: 'My calendar', to: '/employee/calendar', icon: CalendarDays },
    ],
  },
  { label: 'Account', items: [profile('/employee'), password('/employee')] },
]

export const managerNav = [
  { label: null, items: [dashboard('/manager')] },
  {
    label: 'Team',
    items: [
      { label: 'My team', to: '/manager/team', icon: Users },
      { label: 'Team calendar', to: '/manager/team-calendar', icon: CalendarDays },
      { label: 'Pending approvals', to: '/manager/pending-approvals', icon: ClipboardCheck },
      { label: 'Approval history', to: '/manager/approval-history', icon: History },
    ],
  },
  {
    label: 'My leave',
    items: [
      { label: 'Apply for leave', to: '/manager/apply-leave', icon: CalendarPlus },
      { label: 'My applications', to: '/manager/my-applications', icon: FileText },
      { label: 'My leave balance', to: '/manager/leave-balance', icon: Wallet },
    ],
  },
  { label: 'Account', items: [profile('/manager'), password('/manager')] },
]

export const adminNav = [
  {
    label: null,
    items: [dashboard('/admin'), { label: 'Reports', to: '/admin/reports', icon: TrendingUp }],
  },
  {
    label: 'Leave',
    items: [
      { label: 'Pending approvals', to: '/admin/pending-approvals', icon: ClipboardCheck },
      { label: 'Approval history', to: '/admin/approval-history', icon: History },
      { label: 'All applications', to: '/admin/applications', icon: ClipboardList },
      { label: 'Calendar', to: '/admin/calendar', icon: CalendarDays },
      { label: 'Holidays', to: '/admin/holidays', icon: Flag },
    ],
  },
  {
    label: 'People',
    items: [
      { label: 'Employees', to: '/admin/employees', icon: Users },
      { label: 'Departments', to: '/admin/departments', icon: Building2 },
    ],
  },
  {
    label: 'Policy',
    items: [
      { label: 'Leave types', to: '/admin/leave-types', icon: Tags },
      { label: 'Leave balances', to: '/admin/leave-balances', icon: Scale },
      { label: 'Settings', to: '/admin/settings', icon: Settings },
    ],
  },
  {
    label: 'My leave',
    items: [
      { label: 'Apply for leave', to: '/admin/apply-leave', icon: CalendarPlus },
      { label: 'My applications', to: '/admin/my-applications', icon: FileText },
      { label: 'My leave balance', to: '/admin/leave-balance', icon: Wallet },
    ],
  },
  { label: 'Account', items: [profile('/admin'), password('/admin')] },
]