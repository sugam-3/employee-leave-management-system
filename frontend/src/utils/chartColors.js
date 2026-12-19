
export const CHART_COLORS = ['#1b8397', '#4f9468', '#c18c1c', '#8a5a97', '#bf5873', '#35917c', '#cf6a36', '#5a69a8']

export const hexFor = (leaveTypeId) => CHART_COLORS[leaveTypeId % CHART_COLORS.length]
export const PRIMARY_COLOR = CHART_COLORS[0]