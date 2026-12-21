// Dates travel as "YYYY-MM-DD" strings (what the backend wants). These helpers convert them to and from
// local Date objects without the one-day shift that new Date("2027-03-01") can cause.
export function toIsoDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function fromIsoDate(iso) {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day)
}

// What a person reads in the field: nothing picked, only a start, a single day, or a range.
export function describeRange(start, end, format) {
  if (!start) return ''
  if (!end) return `${format(start)} – choose end date`
  if (start === end) return format(start)
  return `${format(start)} – ${format(end)}`
}

// A click on a day either starts a new range or finishes the current one.
// ISO date strings compare correctly as plain text.
export function nextRange(start, end, clickedIso) {
  if (!start || end || clickedIso < start) return { start: clickedIso, end: '' }
  return { start, end: clickedIso }
}