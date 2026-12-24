import { useState } from 'react'
import { Button, Card, Field, PageHeader } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useFeedback } from '../../context/FeedbackContext'
import { api } from '../../services/api'
import { capitalize, shortDate } from '../../services/format'

export default function Profile() {
  const { user, acceptLogin } = useAuth()
  const { success, failure } = useFeedback()
  const blank = { current_password: '', new_password: '', confirm: '' }
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const mismatch = form.confirm && form.confirm !== form.new_password
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value })

  async function save(event) {
    event.preventDefault()
    if (mismatch) return
    setBusy(true)
    try {
      const { data } = await api.post('/auth/change-password', { current_password: form.current_password, new_password: form.new_password })
      acceptLogin(data) // the old token stopped working, so keep the new one
      setForm(blank)
      success('Your password was changed. Other devices were logged out.')
    } catch (error) {
      failure(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="My profile" />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card title="Account details">
          <dl className="divide-y divide-slate-100 text-sm">
            {[['Name', user.full_name], ['Email', user.email], ['Role', capitalize(user.role)], ['Member since', shortDate(user.created_at)]].map(([name, value]) => (
              <div key={name} className="flex justify-between gap-4 py-3"><dt className="text-slate-500">{name}</dt><dd className="min-w-0 font-semibold break-words text-navy-900">{value}</dd></div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-slate-500">To change your name or email, ask an administrator.</p>
        </Card>
        <Card title="Change password">
          {user.is_demo ? (
            <p className="text-sm">This is a shared demo account, so its password is locked. Register your own account to try this feature.</p>
          ) : (
            <form onSubmit={save} className="space-y-4">
              <Field label="Current password" name="current_password" type="password" autoComplete="current-password" required value={form.current_password} onChange={change} />
              <Field label="New password" name="new_password" type="password" autoComplete="new-password" minLength={8} required value={form.new_password} onChange={change} hint="At least 8 characters, mixing letters with numbers or symbols." />
              <Field label="Confirm new password" name="confirm" type="password" autoComplete="new-password" required value={form.confirm} onChange={change} error={mismatch ? 'The passwords do not match.' : ''} />
              <Button type="submit" busy={busy}>Change password</Button>
            </form>
          )}
        </Card>
      </div>
    </>
  )
}
