import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART_COLORS } from '../../utils/chartColors'

function YearTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow">
      <p className="font-semibold text-slate-900">{row.year}</p>
      <p className="text-slate-600">{row.days} approved leave day(s)</p>
      <p className="text-slate-600">{row.applications} request(s)</p>
    </div>
  )
}

export default function YearlyChart({ years }) {
  const rows = years.map((item) => ({
    year: String(item.year),
    days: Number(item.days),
    applications: item.applications,
  }))

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={rows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="year" tick={{ fontSize: 12 }} />
        <YAxis tick={{ fontSize: 12 }} />
        <Tooltip content={<YearTooltip />} cursor={{ fill: '#f1f5f9' }} />
        <Bar dataKey="days" name="Approved days" fill={CHART_COLORS[3]} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}