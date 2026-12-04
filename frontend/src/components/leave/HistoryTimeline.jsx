import { formatDateTime } from '../../utils/formatters'
import { ACTION_LABELS } from '../../utils/leave'

export default function HistoryTimeline({ history }) {
  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <h3 className="font-semibold text-slate-900">History</h3>
      {history.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">Nothing has happened to this application yet.</p>
      ) : (
        <ol className="mt-4 space-y-4 border-l border-slate-200 pl-5">
          {history.map((entry) => (
            <li key={entry.id} className="relative">
              <span className="absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
              <p className="text-sm font-medium text-slate-900">
                {ACTION_LABELS[entry.action] || entry.action}{' '}
                <span className="font-normal text-slate-500">by {entry.by}</span>
              </p>
              <p className="text-xs text-slate-500">{formatDateTime(entry.created_at)}</p>
              {entry.remarks && <p className="mt-1 text-sm text-slate-600">“{entry.remarks}”</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}