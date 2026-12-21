const isEmpty = (value) => value === null || value === undefined || value === ''

// Label and value rows. items: [{ label, value }]. Empty values show a dash; a real 0 stays 0.
export default function DetailList({ items }) {
  return (
    <dl className="divide-y divide-line">
      {items.map(({ label, value }) => (
        <div key={label} className="grid gap-0.5 px-5 py-3 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4">
          <dt className="text-[13px] text-fg-2">{label}</dt>
          <dd className="break-words text-sm text-fg">{isEmpty(value) ? '—' : value}</dd>
        </div>
      ))}
    </dl>
  )
}