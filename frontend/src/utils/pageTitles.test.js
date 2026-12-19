import { describe, expect, it } from 'vitest'
import { pageTitle } from './pageTitles'

describe('pageTitle', () => {
  it('titles ordinary pages', () => {
    expect(pageTitle('/admin/employees')).toBe('Employees')
    expect(pageTitle('/manager/pending-approvals')).toBe('Pending approvals')
  })

  it('titles detail pages and pages whose name depends on the role', () => {
    expect(pageTitle('/admin/employees/5')).toBe('Employee details')
    expect(pageTitle('/admin/applications')).toBe('All applications')
    expect(pageTitle('/employee/applications')).toBe('My applications')
    expect(pageTitle('/admin/calendar')).toBe('Organization calendar')
    expect(pageTitle('/employee/calendar')).toBe('My calendar')
  })

  it('has a safe fallback for unknown pages', () => {
    expect(pageTitle('/employee/something-new')).toBe('ELMS')
  })
})