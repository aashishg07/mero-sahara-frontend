import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import { Button, ErrorBox, Field, Input } from '../components/ui'
import { useAuth } from '../lib/auth'

export default function Login() {
  const { me, login } = useAuth()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  if (me) return <Navigate to="/" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(identifier.trim(), password)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <img src="/logo.png" alt="Mero Sahara" className="mx-auto w-80 max-w-full" />
          <h1 className="mt-4 text-xl font-semibold">Admin dashboard</h1>
          <p className="mt-1 text-sm text-muted">Sign in with your staff account</p>
        </div>
        <form onSubmit={submit} className="space-y-4 rounded-xl border border-line bg-white p-6">
          {error != null && <ErrorBox error={error} />}
          <Field label="Email or phone">
            <Input autoFocus autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
          </Field>
          <Field label="Password">
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          <Button type="submit" busy={busy} className="w-full">
            Sign in
          </Button>
        </form>
      </div>
    </div>
  )
}
