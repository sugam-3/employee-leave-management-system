import { useState } from 'react'
import { Loader2, Search, Users } from 'lucide-react'
import Button from '../../components/common/Button'
import EmptyState from '../../components/common/EmptyState'
import Pagination from '../../components/tables/Pagination'
import useApiQuery from '../../hooks/useApiQuery'
import useDebounce from '../../hooks/useDebounce'
import { listEmployees } from '../../services/employeeService'
import { formatDate } from '../../utils/formatters'

const PAGE_SIZE = 10

export default function TeamPage() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(search)

  const { data, loading, error, reload } = useApiQuery(listEmployees, {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch,
    is_active: 'true',
    ordering: 'full_name',
  })
  const rows = data?.results ?? []
  const count = data?.count ?? 0

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">The employees who report to you.</p>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="border-b border-slate-200 p-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Search your team..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-10 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Code</th>
                <th className="px-4 py-3 font-semibold">Job title</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Hire date</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-100 ${loading && rows.length ? 'opacity-60' : ''}`}>
              {loading && rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                    <Loader2 className="mr-2 inline animate-spin" size={18} /> Loading your team...
                  </td>
                </tr>
              )}
              {error && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center">
                    <p className="text-red-600">{error}</p>
                    <Button variant="secondary" className="mt-3" onClick={reload}>
                      Try again
                    </Button>
                  </td>
                </tr>
              )}
              {!loading && !error && rows.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    <EmptyState
                      icon={Users}
                      title="No team members found"
                      message={
                        debouncedSearch
                          ? 'No one on your team matches that search.'
                          : 'No employees are assigned to you yet. HR assigns reporting managers.'
                      }
                    />
                  </td>
                </tr>
              )}
              {!error &&
                rows.map((employee) => (
                  <tr key={employee.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{employee.full_name}</p>
                      <p className="text-xs text-slate-500">{employee.email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{employee.employee_code}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {employee.job_title}
                      <span className="block text-xs text-slate-500">{employee.department.name}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{employee.phone || '—'}</td>
                    <td className="px-4 py-3 text-slate-700">{formatDate(employee.hire_date)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {count > 0 && <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPageChange={setPage} />}
      </div>
    </div>
  )
}