import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'

// A table that becomes a stack of small cards below 768px. Each cell shows its column name (data-label)
// on a phone, and the header row is hidden there (so sorting is a desktop feature).
const HEAD = 'px-4 py-2.5 text-left font-medium'
const ROW = 'grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-4 md:table-row md:p-0 md:hover:bg-surface-subtle'
const CELL =
  'block min-w-0 text-fg before:mb-0.5 before:block before:text-xs before:text-fg-2 before:content-[attr(data-label)] md:table-cell md:px-4 md:py-3 md:align-middle md:before:hidden'

function SortableHead({ column, ordering, onSort }) {
  const active = ordering === column.field || ordering === `-${column.field}`
  const descending = ordering === `-${column.field}`
  const Icon = !active ? ArrowUpDown : descending ? ArrowDown : ArrowUp
  return (
    <th aria-sort={active ? (descending ? 'descending' : 'ascending') : 'none'} className={HEAD}>
      <button type="button" onClick={() => onSort(column.field)} className="inline-flex items-center gap-1 font-medium hover:text-fg">
        {column.label}
        <Icon size={14} aria-hidden="true" className={active ? 'text-accent-mark' : 'text-fg-3'} />
      </button>
    </th>
  )
}

// columns: [{ label, align?, field? }]. A column with a `field` is sortable when onSort is given.
// ordering is the current sort ("name" or "-name"). Children are TableRow / TableStateRow elements.
export function ResponsiveTable({ columns, busy = false, ordering = '', onSort, children }) {
  return (
    <div className="md:overflow-x-auto">
      <table role="table" className="block w-full text-left text-sm md:table md:min-w-[720px]">
        <thead role="rowgroup" className="hidden bg-surface-subtle text-[13px] text-fg-2 md:table-header-group">
          <tr role="row">
            {columns.map((column) =>
              column.field && onSort ? (
                <SortableHead key={column.label} column={column} ordering={ordering} onSort={onSort} />
              ) : (
                <th key={column.label} className={`${HEAD} ${column.align === 'right' ? 'text-right' : ''}`}>
                  {column.label}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody
          role="rowgroup"
          className={`block divide-y divide-line md:table-row-group ${busy ? 'opacity-60' : ''}`}
        >
          {children}
        </tbody>
      </table>
    </div>
  )
}

export function TableRow({ children }) {
  return (
    <tr role="row" className={ROW}>
      {children}
    </tr>
  )
}

// wide: spans both columns of the phone card (use it for a name or an actions cell)
export function TableCell({ label, wide = false, align = 'left', className = '', children }) {
  return (
    <td
      role="cell"
      data-label={label}
      className={`${CELL} ${wide ? 'col-span-2' : ''} ${align === 'right' ? 'md:text-right' : ''} ${className}`}
    >
      {children}
    </td>
  )
}

// One row that spans the table: for loading, error and empty messages
export function TableStateRow({ colSpan, children }) {
  return (
    <tr role="row" className="block md:table-row">
      <td role="cell" colSpan={colSpan} className="block md:table-cell">
        {children}
      </td>
    </tr>
  )
}