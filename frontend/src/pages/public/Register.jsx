import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Field } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import AuthLayout from '../../layouts/AuthLayout'
import { errorMessage } from '../../services/api'

/** Quick checks in the browser for fast feedback. The backend checks everything again. */
function validate(form) {
  const errors = {}
  if (form.full_name.trim().length < 2) errors.full_name = 'Enter your full name.'
  if (form.password.length < 8) errors.password = 'Use at least 8 characters.'
  else if (/^([a-z]+|\d+)$/i.test(form.password)) errors.password = 'Mix letters with numbers or symbols.'
  if (form.confirm !== form.password) errors.confirm = 'The passwords do not match.'
  return errors
}

export default function Register() {
  const { register } = useAuth()
  const [form, setForm] = useState({ full_name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const problems = validate(form)
    setErrors(problems)
    if (Object.keys(problems).length) return
    setBusy(true)
    try {
      await register({ full_name: form.full_name, email: form.email, password: form.password })
    } catch (problem) {
      setErrors({ form: errorMessage(problem) })
      setBusy(false)
    }
  }

  const bind = (name) => ({
    name,
    value: form[name],
    error: errors[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  })

  return (
    <AuthLayout title="Create your account" subtitle="Sign up as a student. Your administrator will then add you to your courses.">
      {errors.form && <p role="alert" className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{errors.form}</p>}
      <form onSubmit={submit} className="space-y-5">
        <Field label="Full name" autoComplete="name" required {...bind('full_name')} />
        <Field label="Email" type="email" autoComplete="email" required {...bind('email')} />
        <Field label="Password" type="password" autoComplete="new-password" required hint="At least 8 characters, mixing letters with numbers or symbols." {...bind('password')} />
        <Field label="Confirm password" type="password" autoComplete="new-password" required {...bind('confirm')} />
        <Button type="submit" busy={busy} className="w-full">Create account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account? <Link to="/login" className="font-semibold text-brand-700 hover:underline">Log in</Link>
      </p>
    </AuthLayout>
  )
}
