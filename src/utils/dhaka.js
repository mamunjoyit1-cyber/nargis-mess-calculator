// The whole app runs on Bangladesh time (Asia/Dhaka, UTC+6), whatever the phone's own clock/zone says.
// "Today", the current month and every shown time come from here.
export const TIME_ZONE = 'Asia/Dhaka'

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })

// Today as YYYY-MM-DD in Bangladesh.
export function todayDhaka(now = new Date()) {
  return dayFormat.format(now)
}

export const monthDhaka = (now = new Date()) => todayDhaka(now).slice(0, 7)

// A saved timestamp (ms or ISO text) as date + time in Bangladesh time.
export function dhakaDateTime(value, isEnglish) {
  return new Date(value).toLocaleString(isEnglish ? 'en-GB' : 'bn-BD', { timeZone: TIME_ZONE })
}

export function dhakaDate(value, isEnglish, options = { day: 'numeric', month: 'long', year: 'numeric' }) {
  return new Date(value).toLocaleDateString(isEnglish ? 'en-GB' : 'bn-BD', { timeZone: TIME_ZONE, ...options })
}
