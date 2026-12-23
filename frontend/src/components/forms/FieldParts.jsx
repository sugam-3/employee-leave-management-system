export function FieldLabel({ htmlFor, label, required }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-fg">
      {label}
      {required && (
        <span className="ml-0.5 text-danger-solid" aria-hidden="true">
          *
        </span>
      )}
    </label>
  )
}

// Shows the error if there is one, otherwise the hint. The id lets the field point to it (aria-describedby).
export function FieldMessage({ id, error, hint }) {
  if (error)
    return (
      <p id={id} className="mt-1.5 text-xs text-danger-fg">
        {error}
      </p>
    )
  if (hint)
    return (
      <p id={id} className="mt-1.5 text-xs text-fg-2">
        {hint}
      </p>
    )
  return null
}