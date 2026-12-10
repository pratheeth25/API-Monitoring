import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api, message } from '../services/api.js'

export default function AuthPage({ register, onSession }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const location = useLocation()

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const body = Object.fromEntries(new FormData(event.currentTarget))
      const { data } = await api.post(register ? '/auth/register' : '/auth/login', body)
      onSession(data)
      navigate(location.state?.from || '/', { replace: true })
    } catch (failure) {
      setError(message(failure))
    } finally {
      setBusy(false)
    }
  }

  return <section className="card mx-auto max-w-md space-y-4">
    <h1>{register ? 'Create account' : 'Sign in'}</h1>
    <form className="grid gap-4" onSubmit={submit}>
      {register && <label>Name<input name="name" autoComplete="name" maxLength="80" required /></label>}
      <label>Email<input type="email" name="email" autoComplete="email" maxLength="254" required /></label>
      <label>Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={8} required /></label>
      {error && <p className="notice" role="alert">{error}</p>}
      <button className="button" disabled={busy}>{busy ? 'Please wait…' : register ? 'Register' : 'Sign in'}</button>
    </form>
    <Link state={location.state} className="text-sm underline" to={register ? '/login' : '/register'}>
      {register ? 'Already registered? Sign in' : 'Need an account? Register'}
    </Link>
  </section>
}
