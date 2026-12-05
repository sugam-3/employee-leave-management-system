import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { formatDays } from '../../utils/formatters'
import { hexFor } from '../../utils/chartColors'

function TypeTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow">
      <p className="font-semibold text-slate-900">{row.name}</p>
      <p className="text-slate-600">{row.value} leave day(s), {row.share}% of the total</p>
      <p className="text-slate-600">{row.applications} request(s)</p>
    </div>
  )
}

export default function LeaveTypeChart({ leaveTypes }) {
  const rows = leaveTypes
    .filter((item) => Number(item.days) > 0)
    .map((item) => ({
      id: item.leave_type_id,
      name: item.leave_type,
      value: Number(item.days),
      share: item.share_percent,
      applications: item.applications,
    }))

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="h-60 w-full sm:w-1/2">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="90%" paddingAngle={2}>
              {rows.map((row) => (
                <Cell key={row.id} fill={hexFor(row.id)} />
              ))}
            </Pie>
            <Tooltip content={<TypeTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <ul className="w-full space-y-2 text-sm sm:w-1/2">
        {rows.map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-slate-700">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: hexFor(row.id) }} />
              {row.name}
            </span>
            <span className="text-slate-500">
              {formatDays(row.value)} days · {row.share}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}