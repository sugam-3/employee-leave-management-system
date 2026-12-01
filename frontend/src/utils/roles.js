export const ROLES = {
  EMPLOYEE: 'EMPLOYEE',
  MANAGER: 'MANAGER',
  HR_ADMIN: 'HR_ADMIN',
}

export const ROLE_LABELS = {
  EMPLOYEE: 'Employee',
  MANAGER: 'Manager',
  HR_ADMIN: 'HR Administrator',
}

const ROLE_HOME = {
  EMPLOYEE: '/employee/dashboard',
  MANAGER: '/manager/dashboard',
  HR_ADMIN: '/admin/dashboard',
}

export const homePathFor = (role) => ROLE_HOME[role] || '/login'