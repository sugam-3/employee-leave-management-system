const TONES = {
  success: { tone: 'border-success-line bg-success-bg text-success-fg', dot: 'bg-success-dot' },
  warning: { tone: 'border-warning-line bg-warning-bg text-warning-fg', dot: 'bg-warning-dot' },
  danger: { tone: 'border-danger-line bg-danger-bg text-danger-fg', dot: 'bg-danger-dot' },
  neutral: { tone: 'border-neutral-line bg-neutral-bg text-neutral-fg', dot: 'bg-neutral-dot' },
}

const STATUSES = {
  ACTIVE: { label: 'Active', tone: 'success' },
  INACTIVE: { label: 'Inactive', tone: 'neutral' },
  PENDING: { label: 'Pending', tone: 'warning' },
  APPROVED: { label: 'Approved', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
}

export default function StatusBadge({ status }) {
  const known = STATUSES[status]
  const style = TONES[known ? known.tone : 'neutral']
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${style.tone}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {known ? known.label : status}
    </span>
  )
}