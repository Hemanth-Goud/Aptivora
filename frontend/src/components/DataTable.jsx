import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Card, IconButton } from './ui'

const PAGE_SIZE = 10

/**
 * A table on large screens and a list of cards on phones.
 * columns: [{ header, cell: (row) => ..., primary?: true }]
 */
export default function DataTable({ columns, rows, rowKey = (row) => row.id, actions, empty }) {
  const [wantedPage, setPage] = useState(0)
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const page = Math.min(wantedPage, pages - 1) // stay in range when a filter shortens the list
  const visible = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  if (rows.length === 0) return <Card>{empty}</Card>

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-card">
      <table className="hidden w-full text-left text-sm md:table">
        <thead className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500">
          <tr>
            {columns.map((column) => (
              <th key={column.header} scope="col" className="px-5 py-3.5 font-semibold">{column.header}</th>
            ))}
            {actions && <th scope="col" className="px-5 py-3.5 text-right font-semibold">Actions</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {visible.map((row) => (
            <tr key={rowKey(row)} className="transition hover:bg-slate-50/60">
              {columns.map((column) => (
                <td key={column.header} className="px-5 py-3.5 align-middle">{column.cell(row)}</td>
              ))}
              {actions && <td className="px-3 py-2"><div className="flex justify-end gap-0.5">{actions(row)}</div></td>}
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="divide-y divide-slate-100 md:hidden">
        {visible.map((row) => (
          <li key={rowKey(row)} className="p-4">
            <dl className="space-y-2 text-sm">
              {columns.map((column) =>
                column.primary ? (
                  <div key={column.header}>
                    <dt className="sr-only">{column.header}</dt>
                    <dd>{column.cell(row)}</dd>
                  </div>
                ) : (
                  <div key={column.header} className="flex items-center justify-between gap-4">
                    <dt className="text-slate-500">{column.header}</dt>
                    <dd className="min-w-0 text-right">{column.cell(row)}</dd>
                  </div>
                ),
              )}
            </dl>
            {actions && <div className="mt-2 flex flex-wrap justify-end gap-1">{actions(row)}</div>}
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between border-t border-slate-100 px-5 py-2.5 text-sm text-slate-500">
        <span>
          {page * PAGE_SIZE + 1} to {page * PAGE_SIZE + visible.length} of {rows.length}
        </span>
        {pages > 1 && (
          <span className="flex items-center gap-1">
            <IconButton icon={ChevronLeft} label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)} />
            <IconButton icon={ChevronRight} label="Next page" disabled={page === pages - 1} onClick={() => setPage(page + 1)} />
          </span>
        )}
      </div>
    </div>
  )
}
