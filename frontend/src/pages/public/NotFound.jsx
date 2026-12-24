import Logo from '../../components/Logo'
import { Button } from '../../components/ui'
import { homeFor, useAuth } from '../../context/AuthContext'

export default function NotFound() {
  const { user } = useAuth()
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 text-center">
      <Logo />
      <h1 className="mt-10 text-3xl font-extrabold">We cannot find that page</h1>
      <p className="mt-2 mb-8 max-w-sm text-slate-500">The address may be mistyped, or the page may have moved.</p>
      <Button to={user ? homeFor(user) : '/'}>{user ? 'Back to my dashboard' : 'Back to the home page'}</Button>
    </main>
  )
}
