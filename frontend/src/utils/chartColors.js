
export const CHART_COLORS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `var(--data-${n})`)

export const hexFor = (leaveTypeId) => CHART_COLORS[leaveTypeId % CHART_COLORS.length]
export const PRIMARY_COLOR = 'var(--accent-mark)'