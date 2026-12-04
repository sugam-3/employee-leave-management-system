import { ROLES } from './roles'

export const ACTION_LABELS = {
  SUBMITTED: 'Submitted',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
}

export const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

// Requests that are no longer waiting for anyone
export const DECIDED_STATUS_OPTIONS = STATUS_OPTIONS.filter((option) => option.value !== 'PENDING')

const MAX_FILE_BYTES = 5 * 1024 * 1024
const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg']

// Quick feedback in the browser. The backend checks the file again, including its real content.
export function validateAttachment(files) {
  const file = files?.[0]
  if (!file) return true
  const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  if (!ALLOWED_EXTENSIONS.includes(extension)) return 'Upload a PDF, PNG or JPG file.'
  if (file.size > MAX_FILE_BYTES) return 'The file is too large. The maximum size is 5 MB.'
  return true
}

// Where each role's OWN leave pages live (HR's /admin/applications is the organization-wide list).
export function leavePaths(role) {
  if (role === ROLES.MANAGER) {
    return {
      apply: '/manager/apply-leave',
      list: '/manager/my-applications',
      balance: '/manager/leave-balance',
    }
  }
  if (role === ROLES.HR_ADMIN) {
    return {
      apply: '/admin/apply-leave',
      list: '/admin/my-applications',
      balance: '/admin/leave-balance',
    }
  }
  return {
    apply: '/employee/apply-leave',
    list: '/employee/applications',
    balance: '/employee/leave-balance',
  }
}

// Where the review screens live for managers and for HR.
export function approvalPaths(role) {
  const base = role === ROLES.HR_ADMIN ? '/admin' : '/manager'
  return {
    pending: `${base}/pending-approvals`,
    history: `${base}/approval-history`,
    detail: (id) => `${base}/approvals/${id}`,
  }
}