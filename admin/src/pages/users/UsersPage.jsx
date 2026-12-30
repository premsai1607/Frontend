import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { listUsers } from '../../api/dashboard'
import Pagination from '../../components/Pagination'
import StatusBadge from '../../components/StatusBadge'
import { formatDate, initials } from '../../utils/format'

const PAGE_SIZE = 25

export default function UsersPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || ''
  const status = params.get('status') || 'ALL'
  const page = Math.max(1, Number(params.get('page')) || 1)

  const [search, setSearch] = useState(q)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const update = (next) => {
    const merged = { q, status, page: String(page), ...next }
    const clean = {}
    for (const [key, value] of Object.entries(merged)) {
      if (value && !(key === 'status' && value === 'ALL') && !(key === 'page' && value === '1')) clean[key] = value
    }
    setParams(clean, { replace: true })
  }

  // Search as the admin types, after a short pause.
  useEffect(() => {
    if (search.trim() === q) return undefined
    const timer = setTimeout(() => update({ q: search.trim(), page: '1' }), 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  useEffect(() => {
    let active = true
    listUsers({ q, status, page, pageSize: PAGE_SIZE })
      .then((result) => {
        if (!active) return
        setData(result)
        setError('')
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load users')
      })
    return () => {
      active = false
    }
  }, [q, status, page])

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="date-label">Accounts</p>
          <h1>Users</h1>
          <p className="muted">{data ? `${data.total} matching ${data.total === 1 ? 'person' : 'people'}` : 'Loading accounts…'}</p>
        </div>
      </header>

      <div className="toolbar">
        <input
          type="search"
          placeholder="Search name, @username or email"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search users"
        />
        <select value={status} onChange={(event) => update({ status: event.target.value, page: '1' })} aria-label="Status">
          <option value="ALL">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="panel">
        {data?.items?.length ? (
          <ul className="people">
            {data.items.map((user) => (
              <li key={user.id}>
                <span className="avatar">{initials(user.name)}</span>
                <div>
                  <Link to={`/users/${user.id}`}>
                    <strong>{user.name}</strong>
                  </Link>
                  <span>@{user.username}</span>
                </div>
                <p>{user.email}</p>
                <small>
                  <StatusBadge status={user.status} /> {user.reminderCount} reminders
                  {user.reportCount ? ` · ${user.reportCount} reports` : ''} · joined {formatDate(user.createdAt)}
                </small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">{data ? 'No users match.' : 'Loading users…'}</p>
        )}
        {data ? (
          <Pagination
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            onChange={(next) => update({ page: String(next) })}
          />
        ) : null}
      </section>
    </div>
  )
}
