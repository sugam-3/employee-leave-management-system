import { describe, expect, it } from 'vitest'
import { pageTitle } from './pageTitles'

describe('pageTitle', () => {
  it('titles ordinary pages', () => {
    expect(pageTitle('/admin/employees')).toBe('Employees')
    expect(pageTitle('/manager/pending-approvals')).toBe('Pending Approvals')
  })

  it('titles detail pages and pages whose name depends on the role', () => {
    expect(pageTitle('/admin/employees/5')).toBe('Employee Details')
    expect(pageTitle('/admin/applications')).toBe('All Applications')
    expect(pageTitle('/employee/applications')).toBe('My Applications')
    expect(pageTitle('/admin/calendar')).toBe('Organization Calendar')
    expect(pageTitle('/employee/calendar')).toBe('My Calendar')
  })

  it('has a safe fallback for unknown pages', () => {
    expect(pageTitle('/employee/something-new')).toBe('ELMS')
  })
})