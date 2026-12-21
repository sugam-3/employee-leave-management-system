import { filterControlClass } from './controlStyles'

export function FilterBar({ children }) {
  return <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:flex-wrap lg:items-center">{children}</div>
}

// A select that reports the chosen value (not the event). The label is read by screen readers.
export function FilterSelect({ label, value, onChange, children, className = '' }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`${filterControlClass} ${className}`}
    >
      {children}
    </select>
  )
}

export function FilterDate({ label, value, onChange }) {
  return (
    <label className="flex items-center gap-2 text-[13.5px] text-fg-2">
      {label}
      <input
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={filterControlClass}
      />
    </label>
  )
}