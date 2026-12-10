export function formatTime(value) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value || '')
  if (!match) return value || ''
  const hour = Number(match[1])
  return `${hour < 12 ? '오전' : '오후'} ${String(hour % 12 || 12).padStart(2, '0')}:${match[2]}`
}
