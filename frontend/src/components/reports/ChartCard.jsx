import { Loader2 } from 'lucide-react'

// A white card with a title that handles the loading, error and "no data" states for its chart.
export default function ChartCard({ title, subtitle, loading, error, empty, emptyMessage, children, className = '' }) {
  return (
    <section className={`rounded-2xl bg-white p-5 shadow-sm ${className}`}>
      <h3 className="font-semibold text-slate-900">{title}</h3>
      {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}

      <div className="mt-4">
        {loading && (
          <div className="flex items-center justify-center py-14 text-slate-500">
            <Loader2 className="mr-2 animate-spin" size={18} /> Loading...
          </div>
        )}
        {!loading && error && <p className="py-14 text-center text-sm text-red-600">{error}</p>}
        {!loading && !error && empty && (
          <p className="py-14 text-center text-sm text-slate-500">
            {emptyMessage || 'There is no leave data for these filters.'}
          </p>
        )}
        {!loading && !error && !empty && children}
      </div>
    </section>
  )
}