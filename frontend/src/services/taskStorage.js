export const CATEGORIES = ['All', 'Work', 'Personal', 'Health', 'Family']
export const TASK_CATEGORIES = ['Work', 'Personal', 'Health', 'Family']
export const PRIORITIES = ['Critical', 'High', 'Medium', 'Low']
export const TIME_PERIODS = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
]

export function toDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDays(baseDate, offset) {
  const next = new Date(baseDate)
  next.setDate(next.getDate() + offset)
  return next
}

export function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function formatShortDate(dateKey) {
  if (!dateKey) return ''
  const date = parseDateKey(dateKey)
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function formatUpcomingHeading(dateKey) {
  const date = parseDateKey(dateKey)
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

export function formatTime12h(time24) {
  if (!time24) return ''
  const [hStr, mStr] = time24.split(':')
  const hours = Number(hStr)
  if (Number.isNaN(hours)) return time24
  const suffix = hours >= 12 ? 'pm' : 'am'
  const hour12 = hours % 12 || 12
  return `${hour12}:${mStr || '00'} ${suffix}`
}

export function inferPeriodFromTime(time24) {
  if (!time24) return ''
  const hour = Number(time24.split(':')[0])
  if (Number.isNaN(hour)) return ''
  if (hour < 12) return 'morning'
  if (hour < 17) return 'afternoon'
  return 'evening'
}

export function getWeekDays(referenceDate = new Date()) {
  const firstDay = addDays(referenceDate, -((referenceDate.getDay() + 6) % 7))
  const days = []
  for (let offset = 0; offset < 7; offset += 1) {
    const d = addDays(firstDay, offset)
    days.push({
      dateKey: toDateKey(d),
      weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNumber: d.getDate(),
      isToday: toDateKey(d) === toDateKey(referenceDate),
    })
  }
  return days
}
