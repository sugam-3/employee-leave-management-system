import { Loader2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import Button from '../common/Button'

// `query` is the object returned by useApiQuery. `children` receives the loaded data.
export default function DashboardFrame({ query, subtitle, children }) {
  const { user } = useAuth()
  const { data, loading, error, reload } = query
  const name = user.employee?.full_name || user.email

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Welcome, {name}</h2>
        <p className="mt-1 text-slate-500">{subtitle}</p>
      </div>

      {!data && loading && (
        <div className="flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 animate-spin" size={20} /> Loading your dashboard...
        </div>
      )}

      {!data && error && (
        <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
          <p className="text-red-600">{error}</p>
          <Button variant="secondary" className="mt-3" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {data && children(data)}
    </div>
  )
}