import { describe, expect, it } from 'vitest'
import { describeRange, fromIsoDate, nextRange, toIsoDate } from './dateRange'

describe('date helpers', () => {
  it('converts between ISO text and a local date without shifting the day', () => {
    const date = fromIsoDate('2027-03-05')
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2027, 2, 5])
    expect(toIsoDate(new Date(2027, 2, 5))).toBe('2027-03-05')
  })
})

describe('describeRange', () => {
  const format = (value) => `<${value}>`

  it('describes each stage of choosing', () => {
    expect(describeRange('', '', format)).toBe('')
    expect(describeRange('2027-03-01', '', format)).toBe('<2027-03-01> – choose end date')
    expect(describeRange('2027-03-01', '2027-03-01', format)).toBe('<2027-03-01>')
    expect(describeRange('2027-03-01', '2027-03-04', format)).toBe('<2027-03-01> – <2027-03-04>')
  })
})

describe('nextRange', () => {
  it('starts a range, then finishes it, and allows a single day', () => {
    expect(nextRange('', '', '2027-03-01')).toEqual({ start: '2027-03-01', end: '' })
    expect(nextRange('2027-03-01', '', '2027-03-04')).toEqual({ start: '2027-03-01', end: '2027-03-04' })
    expect(nextRange('2027-03-01', '', '2027-03-01')).toEqual({ start: '2027-03-01', end: '2027-03-01' })
  })

  it('starts over when a full range exists or the click is before the start', () => {
    expect(nextRange('2027-03-01', '2027-03-04', '2027-03-10')).toEqual({ start: '2027-03-10', end: '' })
    expect(nextRange('2027-03-05', '', '2027-03-02')).toEqual({ start: '2027-03-02', end: '' })
  })
})