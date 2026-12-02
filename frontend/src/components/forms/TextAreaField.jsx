import { forwardRef } from 'react'

const TextAreaField = forwardRef(function TextAreaField(
  { label, error, hint, required = false, id, className = '', ...props },
  ref,
) {
  const inputId = id || props.name
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      <textarea
        ref={ref}
        id={inputId}
        rows={3}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none transition focus:ring-2 focus:ring-primary/30 ${
          error ? 'border-red-400' : 'border-slate-300 focus:border-primary'
        }`}
        {...props}
      />
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>
      )}
    </div>
  )
})

export default TextAreaField