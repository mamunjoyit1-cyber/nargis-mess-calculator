// The default mess name follows the app language; a custom name typed in Settings is kept as is.
const DEFAULT_NAMES = [
  'Nargis Mess',
  'Nargis Mess Manager',
  'নার্গিস মেস',
  'নার্গিস মেস ম্যানেজার',
]

export function isDefaultMessName(name) {
  const value = (name || '').trim()
  return !value || DEFAULT_NAMES.includes(value)
}

export function displayMessName(name, isEnglish) {
  if (!isDefaultMessName(name)) return name.trim()
  return isEnglish ? 'Nargis Mess Manager' : 'নার্গিস মেস ম্যানেজার'
}
