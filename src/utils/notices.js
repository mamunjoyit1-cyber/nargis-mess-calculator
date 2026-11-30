// Notice board: short messages for everybody (shown on the live page and the dashboard).
// Saved under a normal app key, so backup/restore and cloud sync include it without any change.
export const NOTICES_KEY = 'nargis-mess-notices-v1'

let noticeCounter = 0
export function newNoticeId() {
  noticeCounter += 1
  return `n-${Date.now()}-${noticeCounter}`
}

export function readNotices() {
  try {
    const list = JSON.parse(localStorage.getItem(NOTICES_KEY) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function saveNotices(list) {
  localStorage.setItem(NOTICES_KEY, JSON.stringify(list))
}

// A notice with an end date stays visible through that day; without one it stays until deleted.
export function isActiveNotice(notice, today) {
  return !notice.until || notice.until >= today
}
