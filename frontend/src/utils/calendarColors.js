// Full class names are written out so Tailwind includes them in the build.
export const LEAVE_COLORS = [
  { chip: 'bg-blue-100 text-blue-800 border-blue-200', dot: 'bg-blue-500' },
  { chip: 'bg-green-100 text-green-800 border-green-200', dot: 'bg-green-500' },
  { chip: 'bg-amber-100 text-amber-800 border-amber-200', dot: 'bg-amber-500' },
  { chip: 'bg-purple-100 text-purple-800 border-purple-200', dot: 'bg-purple-500' },
  { chip: 'bg-rose-100 text-rose-800 border-rose-200', dot: 'bg-rose-500' },
  { chip: 'bg-teal-100 text-teal-800 border-teal-200', dot: 'bg-teal-500' },
  { chip: 'bg-orange-100 text-orange-800 border-orange-200', dot: 'bg-orange-500' },
  { chip: 'bg-indigo-100 text-indigo-800 border-indigo-200', dot: 'bg-indigo-500' },
]

// A leave type always gets the same colour, because it is chosen from the type's id.
export const colorFor = (leaveTypeId) => LEAVE_COLORS[leaveTypeId % LEAVE_COLORS.length]