import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getDashboard } from '../api/dashboard'
import SignupChart from '../components/SignupChart'
import { useAuth } from '../context/AuthContext'
import { formatDate } from '../utils/format'

function todayLabel() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  })
}

const cards = [
  { key: 'users', label: 'Users' },
  { key: 'newUsers7d', label: 'New this week' },
  { key: 'activeUsers7d', label: 'Signed in this week' },
  { key: 'reminders', label: 'Reminders' },
  { key: 'reminders7d', label: 'Reminders this week' },
  { key: 'sharedReminders', label: 'Shared' },
  { key: 'friendships', label: 'Friendships' },
  { key: 'pendingRequests', label: 'Pending requests' },
  { key: 'suspendedUsers', label: 'Suspended users' },
  { key: 'plans', label: 'Active plans' },
]

export default function DashboardPage() {
  const { session } = useAuth()
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getDashboard()
      .then((data) => {
        if (active) setStats(data)
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load the dashboard')
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="page">
      <header className="page-header">
        <p className="date-label">{todayLabel()}</p>
        <h1>Dashboard</h1>
      </header>

      <section className="hero">
        <p>Welcome back</p>
        <h2>{session?.admin?.name || 'Admin'}</h2>
        <span>{stats ? `${stats.users} people on Yaad` : 'Loading the latest counts'}</span>
      </section>

      {error ? <p className="form-error">{error}</p> : null}

      {stats?.openReports ? (
        <Link to="/reports" className="alert-banner">
          <strong>{stats.openReports}</strong> open {stats.openReports === 1 ? 'report needs' : 'reports need'} review →
        </Link>
      ) : null}

      <div className="stat-grid">
        {cards.map((card) => (
          <article key={card.key} className="stat-card">
            <span>{card.label}</span>
            <strong>{stats ? stats[card.key] : '—'}</strong>
          </article>
        ))}
      </div>

      <section className="panel">
        <h2>Signups</h2>
        <SignupChart days={stats?.signups} />
      </section>

      <section className="panel">
        <h2>Newest users</h2>
        {stats?.recentUsers?.length ? (
          <ul className="people">
            {stats.recentUsers.map((user) => (
              <li key={user.id}>
                <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
                <div>
                  <Link to={`/users/${user.id}`}>
                    <strong>{user.name}</strong>
                  </Link>
                  <span>@{user.username}</span>
                </div>
                <p>{user.email}</p>
                <small>Joined {formatDate(user.createdAt)}</small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">{stats ? 'No app users yet.' : 'Loading users…'}</p>
        )}
      </section>
    </div>
  )
}
