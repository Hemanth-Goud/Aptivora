import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Field } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import AuthLayout from '../../layouts/AuthLayout'
import { errorMessage } from '../../services/api'

const DEMO = [
  ['Admin', 'admin@aptivora.demo', 'Admin@123'],
  ['Instructor', 'neha@aptivora.demo', 'Teach@123'],
  ['Student', 'aarav@aptivora.demo', 'Learn@123'],
]

export default function Login() {
  const { login, notice } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(form.email, form.password) // App.jsx then redirects to the right dashboard
    } catch (problem) {
      setError(errorMessage(problem))
      setBusy(false)
    }
  }

  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value })

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to continue to your dashboard.">
      {(error || notice) && (
        <p role="alert" className={`mb-5 rounded-xl px-4 py-3 text-sm font-medium ${error ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}>
          {error || notice}
        </p>
      )}
      <form onSubmit={submit} className="space-y-5">
        <Field label="Email" name="email" type="email" autoComplete="email" required value={form.email} onChange={change} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required value={form.password} onChange={change} />
        <Button type="submit" busy={busy} className="w-full">{busy ? 'Logging in' : 'Log in'}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        New to Aptivora? <Link to="/register" className="font-semibold text-brand-700 hover:underline">Create a student account</Link>
      </p>
      <div className="mt-9 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-bold text-navy-900">Demo accounts</p>
        <p className="mt-0.5 mb-3 text-xs text-slate-500">Fictional users for evaluation. Choose one to fill in the form.</p>
        <div className="grid grid-cols-3 gap-2">
          {DEMO.map(([role, email, password]) => (
            <Button key={role} variant="secondary" size="sm" onClick={() => setForm({ email, password })}>{role}</Button>
          ))}
        </div>
      </div>
    </AuthLayout>
  )
}
