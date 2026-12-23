import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART_COLORS } from '../../utils/chartColors'

function DepartmentTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-lg border border-line bg-card px-3 py-2 text-xs shadow">
      <p className="font-semibold text-fg">{row.department}</p>
      <p className="text-fg-2">{row.days} leave day(s) in {row.applications} request(s)</p>
      <p className="text-fg-2">{row.employees} active employee(s)</p>
      <p className="text-fg-2">{row.average} day(s) per employee</p>
    </div>
  )
}

export default function DepartmentChart({ departments }) {
  const rows = departments.map((item) => ({
    department: item.department,
    days: Number(item.days),
    applications: item.applications,
    employees: item.employees,
    average: Number(item.average_days_per_employee),
  }))

  return (
    <ResponsiveContainer width="100%" height={Math.max(240, rows.length * 46)}>
      <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 12 }} />
        <YAxis type="category" dataKey="department" width={130} tick={{ fontSize: 12 }} />
        <Tooltip content={<DepartmentTooltip />} cursor={{ fill: 'var(--surface-2)' }} />
        <Bar dataKey="days" name="Leave days" fill={CHART_COLORS[1]} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}