import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PRIMARY_COLOR } from '../../utils/chartColors'

const shortMonth = (monthNumber) =>
  new Date(2000, monthNumber - 1, 1).toLocaleDateString(undefined, { month: 'short' })

function MonthlyTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow">
      <p className="font-semibold text-slate-900">{row.title}</p>
      <p className="text-slate-600">{row.days} leave day(s)</p>
      <p className="text-slate-600">{row.applications} request(s)</p>
    </div>
  )
}

export default function MonthlyChart({ months }) {
  const spansYears = new Set(months.map((month) => month.year)).size > 1
  const rows = months.map((month) => ({
    label: spansYears ? `${shortMonth(month.month_number)} ${String(month.year).slice(2)}` : shortMonth(month.month_number),
    title: `${shortMonth(month.month_number)} ${month.year}`,
    days: Number(month.days),
    applications: month.applications,
  }))

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={rows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 12 }} interval={0} />
        <YAxis tick={{ fontSize: 12 }} />
        <Tooltip content={<MonthlyTooltip />} cursor={{ fill: '#f1f5f9' }} />
        <Bar dataKey="days" name="Leave days" fill={PRIMARY_COLOR} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}