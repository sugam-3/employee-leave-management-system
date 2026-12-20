// Full class names are written out so Tailwind includes them in the build.
export const LEAVE_COLORS = [
  { chip: 'bg-data-1-soft text-data-1-ink border-data-1-line', dot: 'bg-data-1' },
  { chip: 'bg-data-2-soft text-data-2-ink border-data-2-line', dot: 'bg-data-2' },
  { chip: 'bg-data-3-soft text-data-3-ink border-data-3-line', dot: 'bg-data-3' },
  { chip: 'bg-data-4-soft text-data-4-ink border-data-4-line', dot: 'bg-data-4' },
  { chip: 'bg-data-5-soft text-data-5-ink border-data-5-line', dot: 'bg-data-5' },
  { chip: 'bg-data-6-soft text-data-6-ink border-data-6-line', dot: 'bg-data-6' },
  { chip: 'bg-data-7-soft text-data-7-ink border-data-7-line', dot: 'bg-data-7' },
  { chip: 'bg-data-8-soft text-data-8-ink border-data-8-line', dot: 'bg-data-8' },
]

// A leave type always gets the same colour, because it is chosen from the type's id.
export const colorFor = (leaveTypeId) => LEAVE_COLORS[leaveTypeId % LEAVE_COLORS.length]