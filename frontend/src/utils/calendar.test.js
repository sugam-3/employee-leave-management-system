import { describe, expect, it } from 'vitest'
import { buildMonthGrid, dayInfo, shiftMonth, weekdayIndex } from './calendar'

describe('buildMonthGrid', () => {
  it('fills whole weeks and starts on the right day (March 2027 starts on a Monday)', () => {
    const cells = buildMonthGrid(2027, 3)
    expect(cells[0]).toBe('2027-03-01')
    expect(cells.filter(Boolean)).toHaveLength(31)
    expect(cells.length % 7).toBe(0)
  })

  it('leaves empty cells before a month that starts later in the week (January 2027 starts on a Friday)', () => {
    const cells = buildMonthGrid(2027, 1)
    expect(cells.slice(0, 4)).toEqual([null, null, null, null])
    expect(cells[4]).toBe('2027-01-01')
  })
})

describe('weekdayIndex', () => {
  it('numbers Monday as 0 and Sunday as 6, like the backend', () => {
    expect(weekdayIndex('2027-03-01')).toBe(0)
    expect(weekdayIndex('2027-03-07')).toBe(6)
  })
})

describe('shiftMonth', () => {
  it('moves across year boundaries', () => {
    expect(shiftMonth(2027, 12, 1)).toEqual({ year: 2028, month: 1 })
    expect(shiftMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 })
  })
})

describe('dayInfo', () => {
  const data = {
    weekly_off_days: [5, 6],
    holidays: [{ id: 1, name: 'Founders Day', date: '2027-03-02' }],
    events: [{ id: 1, start_date: '2027-03-01', end_date: '2027-03-08' }],
  }

  it('shows leave on an ordinary working day', () => {
    const day = dayInfo(data, '2027-03-01')
    expect(day.events).toHaveLength(1)
    expect(day.weekend).toBe(false)
    expect(day.holiday).toBeNull()
  })

  it('does not draw leave on a holiday inside the leave range', () => {
    const day = dayInfo(data, '2027-03-02')
    expect(day.holiday.name).toBe('Founders Day')
    expect(day.events).toEqual([])
  })

  it('does not draw leave on a weekly day off', () => {
    const day = dayInfo(data, '2027-03-06')
    expect(day.weekend).toBe(true)
    expect(day.events).toEqual([])
  })
})