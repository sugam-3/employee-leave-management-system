import { forwardRef } from 'react'

const SelectField = forwardRef(function SelectField(
  { label, error, hint, required = false, id, className = '', children, ...props },
  ref,
) {
  const inputId = id || props.name
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      <select
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none transition focus:ring-2 focus:ring-primary/30 disabled:bg-slate-100 disabled:text-slate-500 ${
          error ? 'border-red-400' : 'border-slate-300 focus:border-primary'
        }`}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>
      )}
    </div>
  )
})

export default SelectField