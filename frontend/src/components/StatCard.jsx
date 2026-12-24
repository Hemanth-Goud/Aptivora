import { Link } from 'react-router-dom'

/** One headline number. When "to" is given, the whole card is a link. */
export default function StatCard({ icon: Icon, label, value, note, to }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-3 text-slate-500">
        <span className="text-sm font-semibold">{label}</span>
        <Icon className="size-5 text-brand-600" strokeWidth={1.9} aria-hidden="true" />
      </div>
      <p className="mt-3 text-3xl font-extrabold tracking-tight text-navy-900">{value}</p>
      {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
    </>
  )
  const style = 'block rounded-2xl border border-slate-200/70 bg-white p-5 shadow-card'
  return to ? <Link to={to} className={`${style} transition hover:border-brand-200 hover:shadow-lift`}>{body}</Link> : <div className={style}>{body}</div>
}
