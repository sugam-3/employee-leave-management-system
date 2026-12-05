export const isoDate = (year, month, day) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`

// Monday = 0 ... Sunday = 6 (the same numbering the backend uses)
export function weekdayIndex(iso) {
  return (new Date(`${iso}T00:00:00`).getDay() + 6) % 7
}

export function monthLabel(year, month) {
  return new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

export function shiftMonth(year, month, delta) {
  const moved = new Date(year, month - 1 + delta, 1)
  return { year: moved.getFullYear(), month: moved.getMonth() + 1 }
}

// The days of the month laid out Monday-first. null = an empty cell before/after the month.
export function buildMonthGrid(year, month) {
  const startOffset = (new Date(year, month - 1, 1).getDay() + 6) % 7
  const daysInMonth = new Date(year, month, 0).getDate()
  const cells = Array(startOffset).fill(null)
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(isoDate(year, month, day))
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

// What is on one day: a weekly day off, a holiday, and the leave that really falls on it.
// Leave is only drawn on actual leave days (not on weekends or holidays inside the range).
export function dayInfo(data, iso) {
  const weekend = (data?.weekly_off_days ?? []).includes(weekdayIndex(iso))
  const holiday = (data?.holidays ?? []).find((item) => item.date === iso) ?? null
  const events =
    weekend || holiday
      ? []
      : (data?.events ?? []).filter((event) => event.start_date <= iso && iso <= event.end_date)
  return { weekend, holiday, events }
}

// Fixed when the page loads. Good enough for a calendar that is rarely left open overnight.
const NOW = new Date()
export const TODAY_ISO = isoDate(NOW.getFullYear(), NOW.getMonth() + 1, NOW.getDate())
export const CURRENT_VIEW = { year: NOW.getFullYear(), month: NOW.getMonth() + 1 }
export const MONTH_NAMES = Array.from({ length: 12 }, (_, index) =>
  new Date(2000, index, 1).toLocaleDateString(undefined, { month: 'long' }),
)