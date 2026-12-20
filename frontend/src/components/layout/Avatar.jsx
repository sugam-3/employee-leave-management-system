export default function Avatar({ initials, onDark = false, title }) {
  return (
    <span
      title={title}
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-medium ${
        onDark ? 'border-sidebar-line bg-sidebar-hover text-sidebar-strong' : 'border-line-input bg-card text-fg'
      }`}
    >
      {initials}
    </span>
  )
}