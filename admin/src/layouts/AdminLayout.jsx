import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { getAdminProfile } from '../api/auth'
import { useAuth } from '../context/AuthContext'

export default function AdminLayout() {
  const { session, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const admin = session?.admin
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  // Confirms the stored token still works; a 401 ends the session through the API client.
  useEffect(() => {
    getAdminProfile().catch(() => undefined)
  }, [])

  const signOut = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className={`shell${menuOpen ? ' menu-open' : ''}`}>
      <div className="blob blob-top" />
      <div className="blob blob-bottom" />

      <header className="topbar">
        <button type="button" className="menu-button" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
          <MenuIcon />
        </button>
        <strong>Yaad</strong>
      </header>
      <button type="button" className="backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} />

      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">L</span>
          <div>
            <strong>Yaad</strong>
            <small>Admin</small>
          </div>
        </div>

        <nav>
          <NavLink to="/" end>
            <DashboardIcon />
            Dashboard
          </NavLink>
          <NavLink to="/users">
            <UsersIcon />
            Users
          </NavLink>
          <NavLink to="/reports">
            <ReportsIcon />
            Reports
          </NavLink>
          <NavLink to="/plans">
            <PlansIcon />
            Plans
          </NavLink>
          <NavLink to="/activity">
            <ActivityIcon />
            Activity log
          </NavLink>
          <NavLink to="/settings">
            <SettingsIcon />
            Settings
          </NavLink>
        </nav>

        <div className="sidebar-foot">
          <span className="avatar">{initials(admin?.name)}</span>
          <div>
            <p>{admin?.name}</p>
            <small>{admin?.email}</small>
          </div>
          <button type="button" onClick={signOut}>
            Sign out
          </button>
        </div>
      </aside>

      <section className="workspace">
        <Outlet />
      </section>
    </div>
  )
}

function initials(name) {
  if (!name) return 'A'
  return name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16v2H4V7zm0 5h16v2H4v-2zm0 5h16v2H4v-2z" />
    </svg>
  )
}

function DashboardIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 4h7v7H4V4zm9 0h7v4h-7V4zM4 13h7v7H4v-7zm9-3h7v10h-7V10z" />
    </svg>
  )
}

function UsersIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm7-1a3 3 0 1 0-3-3 3 3 0 0 0 3 3zM3 20a6 6 0 0 1 12 0H3zm13 .5a6.5 6.5 0 0 1 5 2.5h-3.2a7.6 7.6 0 0 0-1.8-2.5z" />
    </svg>
  )
}

function PlansIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 5h16v3H4V5zm0 5h16v9H4v-9zm3 2v5h2v-5H7zm4 0v5h2v-5h-2zm4 0v5h2v-5h-2z" />
    </svg>
  )
}

function ReportsIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 3h2v18H5V3zm3 1h10l-2 4 2 4H8V4z" />
    </svg>
  )
}

function ActivityIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 12h4l3-8 4 16 3-8h4v2h-2.6L14 22 10 8l-1.6 6H3v-2z" />
    </svg>
  )
}

function SettingsIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 8a4 4 0 1 0 4 4 4 4 0 0 0-4-4zm9 5.5v-3l-2.4-.6a7 7 0 0 0-.7-1.7l1.3-2.1-2.1-2.1-2.1 1.3a7 7 0 0 0-1.7-.7L12.9 2h-3l-.6 2.4a7 7 0 0 0-1.7.7L5.5 3.8 3.4 5.9l1.3 2.1a7 7 0 0 0-.7 1.7L1.6 10.3v3l2.4.6a7 7 0 0 0 .7 1.7l-1.3 2.1 2.1 2.1 2.1-1.3a7 7 0 0 0 1.7.7l.6 2.4h3l.6-2.4a7 7 0 0 0 1.7-.7l2.1 1.3 2.1-2.1-1.3-2.1a7 7 0 0 0 .7-1.7z" />
    </svg>
  )
}
