import { forwardRef } from 'react'
import { fieldClass } from './controlStyles'
import { FieldLabel, FieldMessage } from './FieldParts'

const TextAreaField = forwardRef(function TextAreaField(
  { label, error, hint, required = false, id, className = '', ...props },
  ref,
) {
  const inputId = id || props.name
  const messageId = `${inputId}-message`
  return (
    <div className={className}>
      <FieldLabel htmlFor={inputId} label={label} required={required} />
      <textarea
        ref={ref}
        id={inputId}
        rows={3}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? messageId : undefined}
        className={fieldClass({ invalid: Boolean(error), multiline: true })}
        {...props}
      />
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  )
})

export default TextAreaField