const TITLES = {
  dashboard: 'Dashboard',
  profile: 'My profile',
  'change-password': 'Change password',
  employees: 'Employees',
  create: 'Add employee',
  departments: 'Departments',
  team: 'My team',
  'apply-leave': 'Apply for leave',
  'my-applications': 'My applications',
  'leave-balance': 'Leave balance',
  'leave-types': 'Leave types',
  'leave-balances': 'Leave balances',
  settings: 'Settings',
  'pending-approvals': 'Pending approvals',
  'approval-history': 'Approval history',
  notifications: 'Notifications',
  'team-calendar': 'Team calendar',
  holidays: 'Holidays',
  reports: 'Reports and analytics',
}

// The page title shown above the content and in the breadcrumb. Add new pages here.
export function pageTitle(pathname) {
  const parts = pathname.split('/').filter(Boolean)
  const last = parts[parts.length - 1]

  if (/^\d+$/.test(last)) {
    const parent = parts[parts.length - 2]
    if (parent === 'employees') return 'Employee details'
    if (parent === 'approvals') return 'Review request'
    if (parent === 'applications' || parent === 'my-applications') return 'Leave application'
    return 'Details'
  }
  if (last === 'applications') return parts[0] === 'admin' ? 'All applications' : 'My applications'
  if (last === 'calendar') return parts[0] === 'admin' ? 'Organization calendar' : 'My calendar'
  return TITLES[last] || 'ELMS'
}