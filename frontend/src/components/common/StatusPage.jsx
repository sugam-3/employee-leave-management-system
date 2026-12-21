import { Link } from 'react-router-dom'
import { buttonClass } from './buttonStyles'
import Logo from './Logo'

// Full-page message with one way out (used for "Access denied" and "Page not found").
export default function StatusPage({ icon: Icon, title, message, actionTo, actionLabel }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-12 text-center">
      <Logo size="lg" className="mb-10 text-fg" />
      <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card text-fg-2">
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <h1 className="text-[1.5rem] font-semibold leading-tight text-fg">{title}</h1>
      <p className="mt-1.5 max-w-sm text-sm text-fg-2">{message}</p>
      <Link to={actionTo} className={buttonClass({ size: 'lg', className: 'mt-6' })}>
        {actionLabel}
      </Link>
    </main>
  )
}