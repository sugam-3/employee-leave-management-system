// Label and number rows, for example a leave balance. rows: [{ label, value, strong?, danger? }]
export default function SummaryList({ rows }) {
  return (
    <dl className="divide-y divide-line">
      {rows.map(({ label, value, strong = false, danger = false }) => (
        <div
          key={label}
          className={`flex justify-between gap-4 py-2 text-sm ${strong ? 'font-semibold' : ''} ${
            danger ? 'text-danger-fg' : strong ? 'text-fg' : 'text-fg-2'
          }`}
        >
          <dt>{label}</dt>
          <dd className="tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}