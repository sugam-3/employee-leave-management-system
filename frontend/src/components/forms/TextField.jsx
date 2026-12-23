import { forwardRef } from 'react'
import { fieldClass } from './controlStyles'
import { FieldLabel, FieldMessage } from './FieldParts'

const FILE_BUTTON =
  'file:mr-3 file:rounded-md file:border-0 file:bg-surface-2 file:px-2.5 file:py-1 file:text-[13px] file:font-medium file:text-fg'

const TextField = forwardRef(function TextField(
  { label, error, hint, required = false, id, className = '', ...props },
  ref,
) {
  const inputId = id || props.name
  const messageId = `${inputId}-message`
  return (
    <div className={className}>
      <FieldLabel htmlFor={inputId} label={label} required={required} />
      <input
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? messageId : undefined}
        className={`${fieldClass({ invalid: Boolean(error) })} ${FILE_BUTTON}`}
        {...props}
      />
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  )
})

export default TextField