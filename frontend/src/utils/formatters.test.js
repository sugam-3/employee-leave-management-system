import { describe, expect, it } from 'vitest'
import { formatDate, formatDateRange, formatDays } from './formatters'

describe('formatDays', () => {
  it('drops needless decimals', () => {
    expect(formatDays('3.00')).toBe('3')
    expect(formatDays('2.50')).toBe('2.5')
  })
})

describe('formatDate', () => {
  it('shows a dash when there is no date', () => {
    expect(formatDate('')).toBe('—')
    expect(formatDate(null)).toBe('—')
  })

  it('formats a real date', () => {
    expect(formatDate('2027-03-01')).toContain('2027')
  })
})

describe('formatDateRange', () => {
  it('shows one date when start and end are the same, and a range otherwise', () => {
    expect(formatDateRange('2027-03-01', '2027-03-01')).toBe(formatDate('2027-03-01'))
    expect(formatDateRange('2027-03-01', '2027-03-03')).toContain(' – ')
  })
})