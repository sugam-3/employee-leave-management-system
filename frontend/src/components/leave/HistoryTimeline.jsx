import { formatDateTime } from '../../utils/formatters'
import { ACTION_LABELS } from '../../utils/leave'
import Panel from '../common/Panel'

export default function HistoryTimeline({ history }) {
  return (
    <Panel title="History">
      {history.length === 0 ? (
        <p className="text-sm text-fg-2">Nothing has happened to this application yet.</p>
      ) : (
        <ol className="space-y-5 border-l border-line pl-5">
          {history.map((entry) => (
            <li key={entry.id} className="relative">
              <span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-fg-3 ring-4 ring-card" />
              <p className="text-sm font-medium text-fg">
                {ACTION_LABELS[entry.action] || entry.action}{' '}
                <span className="font-normal text-fg-2">by {entry.by}</span>
              </p>
              <p className="text-xs text-fg-2">{formatDateTime(entry.created_at)}</p>
              {entry.remarks && <p className="mt-1 text-sm text-fg-2">“{entry.remarks}”</p>}
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}