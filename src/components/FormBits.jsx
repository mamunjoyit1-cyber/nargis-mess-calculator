// Small pieces shared by every form (see hooks/useFormErrors.js).

// Red message under a wrong field.
export function FieldError({ message }) {
  if (!message) return null
  return (
    <div className="field-error-text" role="alert">
      {message}
    </div>
  )
}

// Red star after the name of a required field.
export function Req() {
  return (
    <span className="req-star" aria-hidden="true">
      *
    </span>
  )
}
