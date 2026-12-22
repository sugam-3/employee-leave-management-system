import { Search } from 'lucide-react'
import { filterControlClass } from './controlStyles'

export function FilterBar({ children }) {
  return <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:flex-wrap lg:items-center">{children}</div>
}

// A search box that reports the typed text (not the event). The placeholder doubles as its accessible name.
export function SearchInput({ value, onChange, placeholder, className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <Search
        size={16}
        strokeWidth={1.75}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-3"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={`${filterControlClass} w-full pl-9`}
      />
    </div>
  )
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