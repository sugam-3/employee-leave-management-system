import { forwardRef } from 'react'
import { fieldClass } from './controlStyles'
import { FieldLabel, FieldMessage } from './FieldParts'

const SelectField = forwardRef(function SelectField(
  { label, error, hint, required = false, id, className = '', children, ...props },
  ref,
) {
  const inputId = id || props.name
  const messageId = `${inputId}-message`
  return (
    <div className={className}>
      <FieldLabel htmlFor={inputId} label={label} required={required} />
      <select
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? messageId : undefined}
        className={fieldClass({ invalid: Boolean(error) })}
        {...props}
      >
        {children}
      </select>
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  )
})

export default SelectField