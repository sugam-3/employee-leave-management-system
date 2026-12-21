import { AlertTriangle, Info, XCircle } from 'lucide-react'

const TONES = {
  info: { box: 'border-line bg-surface-2 text-fg', icon: Info, role: 'note' },
  warning: { box: 'border-warning-line bg-warning-bg text-warning-fg', icon: AlertTriangle, role: 'status' },
  danger: { box: 'border-danger-line bg-danger-bg text-danger-fg', icon: XCircle, role: 'alert' },
}

// A short message inside a page: how it will be reviewed, why something is blocked, what went wrong.
export default function Notice({ tone = 'info', children, className = '' }) {
  const { box, icon: Icon, role } = TONES[tone]
  return (
    <div role={role} className={`flex gap-2.5 rounded-lg border px-3.5 py-3 text-[13.5px] ${box} ${className}`}>
      <Icon size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  )
}