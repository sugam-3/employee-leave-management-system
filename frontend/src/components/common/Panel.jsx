import { useId } from 'react'

// A bordered card. Give it a title (and optionally a description and actions) for a header row.
export default function Panel({ title, description, actions, children, padded = true, className = '' }) {
  const headingId = useId()
  const hasHeader = Boolean(title || actions)

  return (
    <section aria-labelledby={title ? headingId : undefined} className={`rounded-xl border border-line bg-card ${className}`}>
      {hasHeader && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            {title && (
              <h2 id={headingId} className="text-[15px] font-semibold text-fg">
                {title}
              </h2>
            )}
            {description && <p className="mt-0.5 text-[13px] text-fg-2">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={padded ? 'p-5' : ''}>{children}</div>
    </section>
  )
}