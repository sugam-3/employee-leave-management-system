const TITLES = {
  dashboard: 'Dashboard',
  profile: 'My Profile',
  'change-password': 'Change Password',
  employees: 'Employees',
  create: 'Add Employee',
  departments: 'Departments',
  team: 'My Team',
  'apply-leave': 'Apply for Leave',
  'my-applications': 'My Applications',
  'leave-balance': 'Leave Balance',
  'leave-types': 'Leave Types',
  'leave-balances': 'Leave Balances',
  settings: 'Settings',
  'pending-approvals': 'Pending Approvals',
  'approval-history': 'Approval History',
  notifications: 'Notifications',
  'team-calendar': 'Team Calendar',
  holidays: 'Holidays',
  reports: 'Reports & Analytics',
}

// The page title shown in the top bar. Add new pages here.
export function pageTitle(pathname) {
  const parts = pathname.split('/').filter(Boolean)
  const last = parts[parts.length - 1]

  if (/^\d+$/.test(last)) {
    const parent = parts[parts.length - 2]
    if (parent === 'employees') return 'Employee Details'
    if (parent === 'approvals') return 'Review Request'
    if (parent === 'applications' || parent === 'my-applications') return 'Leave Application'
    return 'Details'
  }
  if (last === 'applications') return parts[0] === 'admin' ? 'All Applications' : 'My Applications'
  if (last === 'calendar') return parts[0] === 'admin' ? 'Organization Calendar' : 'My Calendar'
  return TITLES[last] || 'ELMS'
}