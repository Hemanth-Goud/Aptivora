export const percent = (value) => (value === null || value === undefined ? 'No data' : `${Math.round(value * 10) / 10}%`)

export const dateTime = (value) =>
  new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

export const shortDate = (value) =>
  new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export const fileSize = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`)

export const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1)

export function timeAgo(value) {
  const minutes = Math.floor((Date.now() - new Date(value)) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`
  const days = Math.floor(minutes / (24 * 60))
  return days < 30 ? `${days} day${days === 1 ? '' : 's'} ago` : shortDate(value)
}

/** 125 seconds -> "02:05" */
export function clock(totalSeconds) {
  const seconds = Math.max(0, Math.ceil(totalSeconds))
  const two = (number) => String(number).padStart(2, '0')
  const hours = Math.floor(seconds / 3600)
  return `${hours ? `${hours}:` : ''}${two(Math.floor((seconds % 3600) / 60))}:${two(seconds % 60)}`
}

/** The date-and-time input has no time zone, so convert to and from local time. */
export const toInputTime = (iso) => {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export const fromInputTime = (value) => (value ? new Date(value).toISOString() : null)
