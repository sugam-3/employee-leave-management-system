import { ErrorBlock, LoadingBlock } from '../common/QueryStates'

// `query` is the object returned by useApiQuery. `children` receives the loaded data.
export default function DashboardFrame({ query, subtitle, children }) {
  const { data, loading, error, reload } = query

  return (
    <div className="space-y-8">
      {subtitle && <p className="-mt-4 text-sm text-fg-2">{subtitle}</p>}

      {!data && loading && <LoadingBlock label="Loading your dashboard..." />}

      {!data && error && (
        <div className="rounded-xl border border-line bg-card">
          <ErrorBlock message={error} onRetry={reload} />
        </div>
      )}

      {data && children(data)}
    </div>
  )
}