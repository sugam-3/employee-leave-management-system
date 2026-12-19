const STYLES = {
  ACTIVE: { tone: 'border-green-200 bg-green-50 text-green-700', dot: 'bg-green-500' },
  INACTIVE: { tone: 'border-slate-200 bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
  PENDING: { tone: 'border-amber-200 bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
  APPROVED: { tone: 'border-green-200 bg-green-50 text-green-700', dot: 'bg-green-500' },
  REJECTED: { tone: 'border-red-200 bg-red-50 text-red-700', dot: 'bg-red-500' },
  CANCELLED: { tone: 'border-slate-200 bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
}

const LABELS = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
}

export default function StatusBadge({ status }) {
  const style = STYLES[status] || STYLES.INACTIVE
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${style.tone}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {LABELS[status] || status}
    </span>
  )
}