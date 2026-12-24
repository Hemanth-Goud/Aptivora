import { Check } from 'lucide-react'
import { Link } from 'react-router-dom'
import Logo from '../components/Logo'

const POINTS = [
  'Assessments with a timer that survives a page refresh',
  'Topic-by-topic analysis of every result',
  'Study recommendations for the topics you find hard',
]

/** The two-column frame around the login and registration forms. */
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy-900 p-12 text-white lg:flex">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_10%,rgb(79_70_229/0.55),transparent_55%)]" aria-hidden="true" />
        <Link to="/" className="relative w-fit" aria-label="Aptivora home"><Logo light /></Link>
        <div className="relative max-w-md">
          <p className="text-4xl leading-tight font-extrabold tracking-tight text-balance">Learn Smarter. Perform Better. Grow Further.</p>
          <ul className="mt-9 space-y-4 text-brand-100">
            {POINTS.map((point) => (
              <li key={point} className="flex gap-3">
                <Check className="mt-0.5 size-5 shrink-0 text-brand-200" aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-brand-200">AI-Powered Learning &amp; Performance Platform</p>
      </aside>
      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-10 inline-block lg:hidden" aria-label="Aptivora home"><Logo /></Link>
          <h1 className="text-3xl font-extrabold">{title}</h1>
          <p className="mt-2 mb-8 text-slate-500">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  )
}
