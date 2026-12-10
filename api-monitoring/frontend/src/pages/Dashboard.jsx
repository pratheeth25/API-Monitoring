import { useEffect, useState } from 'react'
import MonitorCard from '../components/MonitorCard.jsx'
import MonitorForm from '../components/MonitorForm.jsx'
import { api, auth, message } from '../services/api.js'

export default function Dashboard({ session }) {
  const [monitors, setMonitors] = useState(null)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState({})
  const token = session.token

  useEffect(() => {
    const controller = new AbortController()
    let loading = false
    async function refresh() {
      if (loading) return
      loading = true
      try {
        const { data } = await api.get('/monitors', { ...auth(token), signal: controller.signal })
        setMonitors(data)
      } catch (failure) {
        if (!controller.signal.aborted) setError(message(failure))
      } finally { loading = false }
    }
    refresh()
    const timer = setInterval(refresh, 10000)
    return () => { controller.abort(); clearInterval(timer) }
  }, [token])

  async function add(event) {
    event.preventDefault()
    const form = event.currentTarget
    setAdding(true)
    setError('')
    try {
      const { data } = await api.post('/monitors', Object.fromEntries(new FormData(form)), auth(token))
      setMonitors(current => [data, ...(current ?? []).filter(monitor => monitor._id !== data._id)])
      form.reset()
    } catch (failure) { setError(message(failure)) }
    finally { setAdding(false) }
  }

  async function act(id, action) {
    if (action === 'delete' && !window.confirm('Delete this monitor and its check history?')) return
    setBusy(current => ({ ...current, [id]: action }))
    setError('')
    try {
      if (action === 'check') {
        const { data } = await api.post('/monitors/' + id + '/check', null, auth(token))
        setMonitors(current => current.map(monitor => monitor._id === id ? data : monitor))
      } else {
        await api.delete('/monitors/' + id, auth(token))
        setMonitors(current => current.filter(monitor => monitor._id !== id))
      }
    } catch (failure) { setError(message(failure)) }
    finally { setBusy(current => ({ ...current, [id]: undefined })) }
  }

  return <section className="space-y-5">
    <h1>API monitoring</h1>
    <p className="text-slate-600">Track uptime and response time with HTTP checks every minute.</p>
    <MonitorForm submit={add} busy={adding} />
    {error && <p className="notice" role="alert">{error}</p>}
    {!monitors && !error && <p role="status">Loading monitors…</p>}
    {monitors?.length === 0 && <p>Add a monitor to start collecting results.</p>}
    <div className="grid gap-4 lg:grid-cols-2">
      {monitors?.map(monitor => <MonitorCard key={monitor._id} monitor={monitor} busy={busy[monitor._id]}
        check={id => act(id, 'check')} remove={id => act(id, 'delete')} />)}
    </div>
  </section>
}
