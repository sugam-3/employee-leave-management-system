export default function EmptyState({ icon: Icon, title, message, children }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {Icon && (
        <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500">
          <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
        </span>
      )}
      <h3 className="text-sm font-medium text-slate-900">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}