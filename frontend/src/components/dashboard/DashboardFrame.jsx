import { Loader2 } from 'lucide-react'
import Button from '../common/Button'

// `query` is the object returned by useApiQuery. `children` receives the loaded data.
export default function DashboardFrame({ query, subtitle, children }) {
  const { data, loading, error, reload } = query

  return (
    <div className="space-y-8">
      {subtitle && <p className="-mt-4 text-sm text-slate-500">{subtitle}</p>}

      {!data && loading && (
        <div className="flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 animate-spin" size={18} /> Loading your dashboard...
        </div>
      )}

      {!data && error && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-red-700">{error}</p>
          <Button variant="secondary" className="mt-3" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {data && children(data)}
    </div>
  )
}