import {
  BarChart3, BookOpen, Bot, ClipboardCheck, ClipboardList, FileText, GraduationCap, LayoutDashboard, Library, Lightbulb,
  LogOut, Menu, Sparkles, TrendingUp, UserCog, UserRound, Users, X,
} from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import Logo from '../components/Logo'
import { Loading } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { capitalize } from '../services/format'

// Each role has its own menu: [address, label, icon]
const MENUS = {
  admin: [
    ['', 'Dashboard', LayoutDashboard],
    ['students', 'Students', GraduationCap],
    ['instructors', 'Instructors', UserCog],
    ['courses', 'Courses', BookOpen],
    ['assessments', 'Assessments', ClipboardList],
    ['reports', 'Reports', BarChart3],
    ['assistant', 'AI assistant', Bot],
  ],
  instructor: [
    ['', 'Dashboard', LayoutDashboard],
    ['courses', 'My courses', BookOpen],
    ['generate', 'AI question generator', Sparkles],
    ['questions', 'Question bank', Library],
    ['assessments', 'Assessments', ClipboardList],
    ['students', 'Students', Users],
    ['reports', 'Results and reports', BarChart3],
    ['assistant', 'AI assistant', Bot],
  ],
  student: [
    ['', 'Dashboard', LayoutDashboard],
    ['courses', 'My courses', BookOpen],
    ['materials', 'Study materials', FileText],
    ['assessments', 'Assessments', ClipboardList],
    ['results', 'Results', ClipboardCheck],
    ['progress', 'My progress', TrendingUp],
    ['recommendations', 'Recommendations', Lightbulb],
    ['assistant', 'AI assistant', Bot],
  ],
}

function Sidebar({ user, onLogout }) {
  const link = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-brand-600 text-white' : 'text-brand-200 hover:bg-navy-800 hover:text-white'}`
  return (
    <div className="flex h-full flex-col bg-navy-900 p-4">
      <NavLink to={`/${user.role}`} className="mt-2 mb-8 px-2" aria-label="Aptivora dashboard"><Logo light /></NavLink>
      <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Main">
        {MENUS[user.role].map(([path, label, Icon]) => (
          <NavLink key={path} to={`/${user.role}${path && `/${path}`}`} end={path === ''} className={link}>
            <Icon className="size-5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-4 space-y-1 border-t border-navy-700 pt-4">
        <NavLink to={`/${user.role}/profile`} className={link}>
          <UserRound className="size-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block truncate">{user.full_name}</span>
            <span className="block text-xs font-medium opacity-80">{capitalize(user.role)}</span>
          </span>
        </NavLink>
        <button type="button" onClick={onLogout} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-brand-200 transition hover:bg-navy-800 hover:text-white">
          <LogOut className="size-5" aria-hidden="true" /> Log out
        </button>
      </div>
    </div>
  )
}

export default function DashboardLayout() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)

  // Close the phone menu and return to the top whenever the page changes.
  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => event.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block"><Sidebar user={user} onLogout={logout} /></aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <Logo />
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="rounded-lg p-2 text-navy-900 hover:bg-slate-100">
          <Menu className="size-6" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/50" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85%]">
            <Sidebar user={user} onLogout={logout} />
            <button type="button" autoFocus onClick={() => setOpen(false)} aria-label="Close menu" className="absolute top-6 right-4 rounded-lg p-1.5 text-brand-200 hover:bg-navy-800">
              <X className="size-5" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-9 lg:py-9">
        <Suspense fallback={<Loading />}><Outlet /></Suspense>
      </main>
    </div>
  )
}
