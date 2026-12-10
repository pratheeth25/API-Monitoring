import { lazy, Suspense, useState } from 'react'
import { Link, Navigate, Route, Routes } from 'react-router-dom'
import Navbar from './components/Navbar.jsx'
import AuthPage from './pages/AuthPage.jsx'
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))

const sessionKey = 'api-monitoring-session'

function readSession() {
  try { return JSON.parse(sessionStorage.getItem(sessionKey)) } catch { return null }
}

export default function App() {
  const [session, setSession] = useState(readSession)

  function updateSession(value) {
    if (value) sessionStorage.setItem(sessionKey, JSON.stringify(value))
    else sessionStorage.removeItem(sessionKey)
    setSession(value)
  }

  return <>
    <Navbar session={session} signOut={() => updateSession(null)} />
    <main className="mx-auto max-w-6xl px-5 py-8">
      <Suspense fallback={<p role="status">Loading dashboard...</p>}><Routes>
        <Route path="/" element={session ? <Dashboard session={session} /> : <Navigate to="/login" replace />} />
        <Route path="/login" element={<AuthPage key="login" onSession={updateSession} />} />
        <Route path="/register" element={<AuthPage key="register" register onSession={updateSession} />} />
        <Route path="*" element={<div className="card space-y-3"><h1>Page not found</h1><Link className="button" to="/">Go home</Link></div>} />
      </Routes></Suspense>
    </main>
  </>
}
