import { NavLink } from 'react-router-dom'

const navClass = ({ isActive }) => isActive ? 'font-semibold text-blue-800' : 'text-slate-700 hover:underline'

export default function Navbar({ session, signOut }) {
  return <header className="border-b border-slate-200 bg-white">
    <nav aria-label="Main navigation" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 text-sm">
      <NavLink to="/" className="mr-auto text-xl font-bold text-blue-800">TravelBook</NavLink>
      <NavLink to="/" end className={navClass}>Find a bus</NavLink>
      <NavLink to="/bookings" className={navClass}>My bookings</NavLink>
      {session ? <>
        <span className="text-slate-600">{session.user.name}</span>
        <button className="secondary" onClick={signOut}>Sign out</button>
      </> : <>
        <NavLink to="/login" className={navClass}>Sign in</NavLink>
        <NavLink to="/register" className="button">Register</NavLink>
      </>}
    </nav>
  </header>
}
