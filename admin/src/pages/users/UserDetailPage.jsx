import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { deleteUser, getUser, reactivateUser, signOutUser, suspendUser } from '../../api/dashboard'
import StatusBadge from '../../components/StatusBadge'
import { formatDate, initials, REPORT_REASONS } from '../../utils/format'

const COUNT_LABELS = [
  ['reminders', 'Reminders'],
  ['friends', 'Friends'],
  ['sharedSent', 'Shared sent'],
  ['sharedReceived', 'Shared received'],
  ['reportsAgainst', 'Reports against'],
  ['reportsFiled', 'Reports filed'],
  ['blockedBy', 'Blocked by'],
]

export default function UserDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [reason, setReason] = useState('')

  const load = useCallback(() => {
    return getUser(id)
      .then((data) => {
        setUser(data)
        setError('')
      })
      .catch((err) => setError(err.message || 'Could not load this user'))
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const act = async (action, successMessage) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await action()
      if (result && result.id) setUser(result)
      setNotice(successMessage)
    } catch (err) {
      setError(err.message || 'That did not work')
    } finally {
      setBusy(false)
    }
  }

  const onSuspend = (event) => {
    event.preventDefault()
    if (reason.trim().length < 3) {
      setError('Give a short reason for the suspension.')
      return
    }
    act(() => suspendUser(id, reason.trim()), 'Account suspended and signed out of every device.').then(() => setReason(''))
  }

  const onDelete = async () => {
    const typed = window.prompt(
      `This permanently deletes @${user.username} and all of their data. Type the username to confirm.`,
    )
    if (typed?.trim().replace(/^@/, '') !== user.username) return
    setBusy(true)
    try {
      await deleteUser(id)
      navigate('/users', { replace: true })
    } catch (err) {
      setError(err.message || 'Could not delete this user')
      setBusy(false)
    }
  }

  if (!user) {
    return (
      <div className="page">
        <Link to="/users" className="back-link">← Users</Link>
        {error ? <p className="form-error">{error}</p> : <p className="empty">Loading…</p>}
      </div>
    )
  }

  return (
    <div className="page">
      <Link to="/users" className="back-link">← Users</Link>

      <section className="panel user-head">
        <span className="avatar avatar-lg">{initials(user.name)}</span>
        <div>
          <h1>{user.name}</h1>
          <p className="muted">
            @{user.username} · {user.email}
          </p>
          <p className="muted">
            <StatusBadge status={user.status} /> Joined {formatDate(user.createdAt)} · last sign-in{' '}
            {formatDate(user.lastLoginAt, true)}
          </p>
          {user.status === 'SUSPENDED' && user.suspendedReason ? (
            <p className="muted">Reason: {user.suspendedReason}</p>
          ) : null}
        </div>
      </section>

      {error ? <p className="form-error">{error}</p> : null}
      {notice ? <p className="form-success">{notice}</p> : null}

      <div className="stat-grid">
        {COUNT_LABELS.map(([key, label]) => (
          <article key={key} className="stat-card">
            <span>{label}</span>
            <strong>{user.counts[key]}</strong>
          </article>
        ))}
      </div>

      <section className="panel">
        <h2>Actions</h2>
        <p className="muted small">Reminder titles and notes stay private; staff only see counts.</p>
        <div className="action-row">
          {user.status === 'SUSPENDED' ? (
            <button type="button" className="ghost" disabled={busy} onClick={() => act(() => reactivateUser(id), 'Account reactivated.')}>
              Reactivate account
            </button>
          ) : (
            <form className="suspend-form" onSubmit={onSuspend}>
              <input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Reason for suspension (shown in the audit log)"
                maxLength={500}
                aria-label="Suspension reason"
              />
              <button type="submit" className="danger" disabled={busy}>
                Suspend
              </button>
            </form>
          )}
          <button type="button" className="ghost" disabled={busy} onClick={() => act(() => signOutUser(id), 'Signed out of every device.')}>
            Sign out everywhere
          </button>
          <button type="button" className="danger" disabled={busy} onClick={onDelete}>
            Delete account
          </button>
        </div>
      </section>

      <section className="panel">
        <h2>Reports about this user</h2>
        {user.reports.length ? (
          <ul className="report-list">
            {user.reports.map((report) => (
              <li key={report.id}>
                <div>
                  <strong>{REPORT_REASONS[report.reason] || report.reason}</strong> <StatusBadge status={report.status} />
                </div>
                {report.details ? <p>{report.details}</p> : null}
                <small>
                  {report.reporter ? `by @${report.reporter.username}` : 'by a deleted account'} · {formatDate(report.createdAt, true)}
                </small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">No reports.</p>
        )}
      </section>
    </div>
  )
}
