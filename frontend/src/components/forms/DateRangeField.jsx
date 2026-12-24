import { useEffect, useId, useRef, useState } from 'react'
import { DayFlag, DayPicker, SelectionState, UI } from 'react-day-picker'
import { CalendarDays } from 'lucide-react'
import { describeRange, fromIsoDate, nextRange, toIsoDate } from '../../utils/dateRange'
import { formatDate } from '../../utils/formatters'
import { controlClass } from './controlStyles'

// The calendar is styled entirely from our tokens, so it follows the light and dark themes.
const CLASS_NAMES = {
  [UI.Months]: 'relative',
  [UI.Month]: 'space-y-2',
  [UI.MonthCaption]: 'flex h-8 items-center justify-center',
  [UI.CaptionLabel]: 'text-sm font-medium text-fg',
  [UI.Nav]: 'absolute inset-x-0 top-0 flex h-8 items-center justify-between',
  [UI.PreviousMonthButton]:
    'flex h-8 w-8 items-center justify-center rounded-lg text-fg-2 hover:bg-surface-2 hover:text-fg disabled:opacity-40',
  [UI.NextMonthButton]:
    'flex h-8 w-8 items-center justify-center rounded-lg text-fg-2 hover:bg-surface-2 hover:text-fg disabled:opacity-40',
  [UI.Chevron]: 'h-4 w-4 fill-current',
  [UI.MonthGrid]: 'border-separate border-spacing-y-1',
  [UI.Weekday]: 'h-8 w-9 text-center text-xs font-medium text-fg-2',
  [UI.Day]: 'p-0 text-center',
  [UI.DayButton]: 'flex h-9 w-9 items-center justify-center rounded-lg text-sm text-fg hover:bg-surface-2',
  [SelectionState.range_start]:
    'rounded-l-lg bg-accent-soft [&>button]:bg-accent [&>button]:text-on-accent [&>button]:hover:bg-accent-hover',
  [SelectionState.range_end]:
    'rounded-r-lg bg-accent-soft [&>button]:bg-accent [&>button]:text-on-accent [&>button]:hover:bg-accent-hover',
  [SelectionState.range_middle]: 'bg-accent-soft [&>button]:rounded-none [&>button]:hover:bg-transparent',
  [DayFlag.today]: '[&>button]:underline [&>button]:underline-offset-4',
  [DayFlag.disabled]: 'opacity-40',
}

export default function DateRangeField({ label = 'Dates', start, end, onChange, error, required = false }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const labelId = useId()
  const triggerId = useId()

  // Escape closes the calendar; a press outside it closes it too
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  const text = describeRange(start, end, formatDate)
  const selected = start ? { from: fromIsoDate(start), to: end ? fromIsoDate(end) : undefined } : undefined

  const handleDayClick = (day) => {
    const next = nextRange(start, end, toIsoDate(day))
    onChange(next)
    if (next.end) {
      setOpen(false)
      triggerRef.current?.focus()
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <span id={labelId} className="mb-1 block text-sm font-medium text-fg">
        {label}
        {required && (
          <span className="ml-0.5 text-danger-solid" aria-hidden="true">
            *
          </span>
        )}
      </span>

      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-labelledby={`${labelId} ${triggerId}`}
        onClick={() => setOpen((current) => !current)}
        className={`${controlClass} flex w-full items-center justify-between gap-2 text-left ${
          error ? 'border-danger-dot!' : ''
        }`}
      >
        <span className={text ? 'text-fg' : 'text-placeholder'}>{text || 'Select dates'}</span>
        <CalendarDays size={16} strokeWidth={1.75} className="shrink-0 text-fg-3" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose dates"
          className="absolute left-0 z-30 mt-2 w-[19.5rem] max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-card p-3 shadow-lg"
        >
          <DayPicker
            mode="range"
            selected={selected}
            onDayClick={handleDayClick}
            defaultMonth={start ? fromIsoDate(start) : undefined}
            weekStartsOn={1}
            classNames={CLASS_NAMES}
          />
          <p className="px-1 pt-2 text-xs text-fg-2">
            Click the first day, then the last day. For a single day, click it twice.
          </p>
        </div>
      )}

      {error && <p className="mt-1 text-[13px] text-danger-fg">{error}</p>}
    </div>
  )
}