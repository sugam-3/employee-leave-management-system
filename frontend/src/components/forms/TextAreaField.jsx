import { forwardRef } from 'react'

const TextAreaField = forwardRef(function TextAreaField(
  { label, error, hint, required = false, id, className = '', ...props },
  ref,
) {
  const inputId = id || props.name
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-medium text-slate-800">
        {label}
        {required && (
          <span className="ml-0.5 text-red-600" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <textarea
        ref={ref}
        id={inputId}
        rows={3}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:ring-2 ${
          error
            ? 'border-red-500 focus:ring-red-500/20'
            : 'border-slate-300 hover:border-slate-400 focus:border-primary focus:ring-primary/20'
        }`}
        {...props}
      />
      {error ? (
        <p className="mt-1.5 text-xs text-red-700">{error}</p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>
      )}
    </div>
  )
})

export default TextAreaField