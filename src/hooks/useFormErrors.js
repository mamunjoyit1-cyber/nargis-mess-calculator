import { useCallback, useEffect, useState } from 'react'

// One rule for every form: a field that is empty or wrong turns red, a short red
// message shows under it, the page scrolls to the first red field, and typing in a
// field clears its red.
//
//   const { errors, fail, clear, reset, mark } = useFormErrors()
//   if (fail({ title: !title.trim() && t('form.required'), amount: bad && t('x') })) return
//   <input {...mark('title')} onChange={(e) => { setTitle(e.target.value); clear('title') }} />
//   <FieldError message={errors.title} />
//
// Put the checks in the order the fields appear on the page: the first one is scrolled to.
export function useFormErrors() {
  const [errors, setErrors] = useState({})
  const [tick, setTick] = useState(0)

  // `next` maps field name -> message (or a falsy value when the field is fine).
  // Returns true when at least one field is wrong.
  const fail = useCallback((next) => {
    const clean = {}
    Object.entries(next).forEach(([field, message]) => {
      if (message) clean[field] = message
    })
    setErrors(clean)
    if (Object.keys(clean).length === 0) return false
    setTick((n) => n + 1)
    return true
  }, [])

  const clear = useCallback((field) => {
    setErrors((current) => {
      if (!current[field]) return current
      const rest = { ...current }
      delete rest[field]
      return rest
    })
  }, [])

  const reset = useCallback(() => setErrors({}), [])

  useEffect(() => {
    if (!tick) return
    // the same field can be on the page twice (desktop and phone layouts): take the one that is shown
    const first = Array.from(document.querySelectorAll('[data-error="true"]')).find(
      (element) => element.getClientRects().length > 0
    )
    if (!first) return
    first.scrollIntoView({ block: 'center', behavior: 'smooth' })
    const target = first.matches('input, select, textarea, button')
      ? first
      : first.querySelector('input, select, textarea, button')
    target?.focus({ preventScroll: true })
  }, [tick])

  // Spread on the field: adds the red look and the marker used for scrolling.
  const mark = (field, baseClass = '') =>
    errors[field]
      ? { className: `${baseClass} field-error`.trim(), 'data-error': 'true', 'aria-invalid': 'true' }
      : baseClass
        ? { className: baseClass }
        : {}

  return { errors, fail, clear, reset, mark }
}
