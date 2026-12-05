// The same order as the calendar colours (blue, green, amber, purple, rose, teal, orange, indigo),
// so a leave type has the same colour on the calendar and in the charts.
export const CHART_COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#9333ea', '#e11d48', '#0d9488', '#ea580c', '#4f46e5']

export const hexFor = (leaveTypeId) => CHART_COLORS[leaveTypeId % CHART_COLORS.length]
export const PRIMARY_COLOR = CHART_COLORS[0]