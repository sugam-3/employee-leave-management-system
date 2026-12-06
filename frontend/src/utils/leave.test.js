import { describe, expect, it } from 'vitest'
import { approvalPaths, leavePaths, validateAttachment } from './leave'

const file = (name, size = 10) => ({ name, size })

describe('validateAttachment', () => {
  it('accepts having no file at all', () => {
    expect(validateAttachment([])).toBe(true)
    expect(validateAttachment(undefined)).toBe(true)
  })

  it('accepts a small PDF, PNG or JPG (any letter case)', () => {
    expect(validateAttachment([file('note.pdf')])).toBe(true)
    expect(validateAttachment([file('SCAN.PNG')])).toBe(true)
    expect(validateAttachment([file('photo.jpeg')])).toBe(true)
  })

  it('rejects other file types', () => {
    expect(validateAttachment([file('virus.exe')])).toBe('Upload a PDF, PNG or JPG file.')
  })

  it('rejects files over 5 MB', () => {
    expect(validateAttachment([file('big.pdf', 5 * 1024 * 1024 + 1)])).toMatch(/too large/i)
  })
})

describe('where each role finds its pages', () => {
  it('has personal leave pages for every role', () => {
    expect(leavePaths('EMPLOYEE').list).toBe('/employee/applications')
    expect(leavePaths('MANAGER').list).toBe('/manager/my-applications')
    expect(leavePaths('HR_ADMIN').list).toBe('/admin/my-applications')
  })

  it('has approval pages for managers and HR', () => {
    expect(approvalPaths('MANAGER').pending).toBe('/manager/pending-approvals')
    expect(approvalPaths('HR_ADMIN').detail(7)).toBe('/admin/approvals/7')
  })
})