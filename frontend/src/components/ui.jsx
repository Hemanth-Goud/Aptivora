/** Small building blocks used on every page, so buttons and forms always look the same. */
import { AlertTriangle, Inbox, LoaderCircle, Search } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'

const BUTTONS = {
  primary: 'bg-brand-600 text-white shadow-sm hover:bg-brand-700',
  secondary: 'border border-slate-200 bg-white text-navy-900 hover:border-slate-300 hover:bg-slate-50',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-navy-900',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  dark: 'bg-navy-900 text-white hover:bg-navy-800',
}
const SIZES = { sm: 'h-9 px-3 text-sm', md: 'h-11 px-5 text-sm', lg: 'h-13 px-7 text-base' }

export function Button({ variant = 'primary', size = 'md', busy = false, icon: Icon, to, className = '', children, ...props }) {
  const style = `inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition duration-150 disabled:opacity-55 ${BUTTONS[variant]} ${SIZES[size]} ${className}`
  const content = (
    <>
      {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : Icon && <Icon className="size-4" aria-hidden="true" />}
      {children}
    </>
  )
  if (to) return <Link to={to} className={style} {...props}>{content}</Link>
  return (
    <button type="button" className={style} {...props} disabled={busy || props.disabled}>
      {content}
    </button>
  )
}

/** A small square button that shows only an icon. The label is read by screen readers. */
export function IconButton({ icon: Icon, label, danger = false, ...props }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={`inline-flex size-9 items-center justify-center rounded-lg text-slate-500 transition disabled:opacity-40 ${danger ? 'hover:bg-red-50 hover:text-red-600' : 'hover:bg-slate-100 hover:text-navy-900'}`}
      {...props}
    >
      <Icon className="size-4.5" aria-hidden="true" />
    </button>
  )
}

export function Card({ title, subtitle, action, className = '', children }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-card sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

const TONES = {
  gray: 'bg-slate-100 text-slate-700',
  indigo: 'bg-brand-50 text-brand-700',
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-800',
  red: 'bg-red-50 text-red-700',
}
export function Badge({ tone = 'gray', children }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${TONES[tone]}`}>{children}</span>
}

const INPUT =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-navy-900 transition placeholder:text-slate-400 hover:border-slate-300 focus:border-brand-500 focus:ring-3 focus:ring-brand-100 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500'

/** A label, an input and a hint or error, connected for screen readers. */
export function Field({ label, hint, error, as = 'input', className = '', children, ...props }) {
  const id = useId()
  const Tag = as
  const height = as === 'textarea' ? 'min-h-24 py-2.5' : 'h-11'
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-navy-900">
        {label}
      </label>
      <Tag id={id} className={`${INPUT} ${height} ${error ? 'border-red-400' : ''}`} aria-invalid={Boolean(error)} aria-describedby={hint || error ? `${id}-help` : undefined} {...props}>
        {children}
      </Tag>
      {(error || hint) && (
        <p id={`${id}-help`} className={`mt-1.5 text-xs ${error ? 'font-medium text-red-600' : 'text-slate-500'}`}>
          {error || hint}
        </p>
      )}
    </div>
  )
}

export function SearchInput({ value, onChange, placeholder }) {
  return (
    <div className="relative min-w-0 flex-1 basis-60">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={placeholder} className={`${INPUT} h-11 pl-10`} />
    </div>
  )
}

/** options: [[value, label], ...] */
export function FilterSelect({ label, value, onChange, options }) {
  return (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className={`${INPUT} h-11 w-[calc(50%-0.375rem)]! sm:w-auto! sm:max-w-60`}>
      {options.map(([optionValue, text]) => (
        <option key={optionValue} value={optionValue}>
          {text}
        </option>
      ))}
    </select>
  )
}

/** Shows text between `backticks` as code, which programming questions need. */
export function CodeText({ children }) {
  return children.split(/`([^`]+)`/).map((part, index) =>
    index % 2 ? <code key={index} className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[0.92em] font-medium text-navy-900">{part}</code> : part,
  )
}

export const FilterBar = ({ children }) => <div className="mb-5 flex flex-wrap items-center gap-3">{children}</div>

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold sm:text-[1.75rem]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-slate-500 sm:text-base">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  )
}

export function Loading({ label = 'Loading' }) {
  // The free server sleeps when idle, so explain a long wait instead of just spinning.
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 5000)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div className="flex min-h-60 flex-col items-center justify-center gap-3 text-center text-slate-500" role="status">
      <LoaderCircle className="size-7 animate-spin text-brand-600" aria-hidden="true" />
      <p className="text-sm font-medium">{label}…</p>
      {slow && <p className="max-w-xs text-sm">The server is waking up after a quiet period. This can take about a minute.</p>}
    </div>
  )
}

export function Empty({ icon: Icon = Inbox, title, message, children }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <span className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="font-bold text-navy-900">{title}</p>
      {message && <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center" role="alert">
      <AlertTriangle className="mb-3 size-9 text-amber-500" aria-hidden="true" />
      <p className="font-bold text-navy-900">This page could not be loaded</p>
      <p className="mt-1 max-w-md text-sm text-slate-500">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

/** Shows loading, error, or the content. Keeps old content visible while it refreshes. */
export function Await({ request, children }) {
  if (request.error) return <ErrorState message={request.error} onRetry={request.reload} />
  if (!request.data) return <Loading />
  return children(request.data)
}
