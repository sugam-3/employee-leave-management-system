import { Loader2 } from 'lucide-react'
import Button from './Button'

export function LoadingBlock({ label = 'Loading...', className = 'py-16' }) {
  return (
    <div role="status" className={`flex items-center justify-center gap-2 text-fg-2 ${className}`}>
      <Loader2 size={18} className="animate-spin" aria-hidden="true" />
      {label}
    </div>
  )
}

export function ErrorBlock({ message, onRetry, className = 'px-6 py-12' }) {
  return (
    <div role="alert" className={`text-center ${className}`}>
      <p className="text-danger-fg">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}