export default function EmptyState({ icon: Icon, title, message, children }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {Icon && (
        <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-fg-2">
          <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
        </span>
      )}
      <h3 className="text-sm font-medium text-fg">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-fg-2">{message}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}