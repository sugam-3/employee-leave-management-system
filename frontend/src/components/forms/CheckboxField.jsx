import { forwardRef } from 'react'

const CheckboxField = forwardRef(function CheckboxField({ label, hint, id, className = '', ...props }, ref) {
  const inputId = id || props.name
  return (
    <div className={className}>
      <label htmlFor={inputId} className="flex items-start gap-2.5 text-[13.5px] text-fg">
        <input ref={ref} id={inputId} type="checkbox" className="mt-0.5 h-4 w-4 rounded accent-accent-mark" {...props} />
        <span>
          <span className="font-medium">{label}</span>
          {hint && <span className="mt-0.5 block text-xs text-fg-2">{hint}</span>}
        </span>
      </label>
    </div>
  )
})

export default CheckboxField