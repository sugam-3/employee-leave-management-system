import Panel from '../common/Panel'
import { ErrorBlock, LoadingBlock } from '../common/QueryStates'

// A card with a title that handles the loading, error and "no data" states for its chart.
export default function ChartCard({ title, subtitle, loading, error, empty, emptyMessage, children, className = '' }) {
  return (
    <Panel title={title} description={subtitle} className={className}>
      {loading && <LoadingBlock label="Loading..." className="py-14" />}
      {!loading && error && <ErrorBlock message={error} className="py-14" />}
      {!loading && !error && empty && (
        <p className="py-14 text-center text-sm text-fg-2">
          {emptyMessage || 'There is no leave data for these filters.'}
        </p>
      )}
      {!loading && !error && !empty && children}
    </Panel>
  )
}