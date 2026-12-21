// The row at the top of a page: a short description on the left, the main actions on the right.
export default function PageToolbar({ description, children }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      {description ? <p className="max-w-prose text-sm text-fg-2">{description}</p> : <span />}
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}