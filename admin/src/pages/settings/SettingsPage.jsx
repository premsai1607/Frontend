import { useState } from 'react'
import { changeAdminPassword, logoutEverywhere } from '../../api/auth'
import { useAuth } from '../../context/AuthContext'

function passwordProblem(value) {
  if (value.length < 12) return 'Use at least 12 characters.'
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'Use at least one letter and one number.'
  return ''
}

export default function SettingsPage() {
  const { session, replaceSession, logout } = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    const problem = passwordProblem(next)
    if (problem) return setError(problem)
    if (next !== confirm) return setError('The new passwords do not match.')
    setBusy(true)
    try {
      replaceSession(await changeAdminPassword(current, next))
      setCurrent('')
      setNext('')
      setConfirm('')
      setNotice('Password changed. Other admin sessions for this account were signed out.')
    } catch (err) {
      setError(err.message || 'Could not change the password')
    } finally {
      setBusy(false)
    }
  }

  const endAll = async () => {
    if (!window.confirm('Sign out of every admin session for this account, including this one?')) return
    try {
      await logoutEverywhere()
    } finally {
      logout()
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="date-label">Your account</p>
          <h1>Settings</h1>
          <p className="muted">{session?.admin?.email}</p>
        </div>
      </header>

      <section className="panel narrow">
        <h2>Change password</h2>
        <form className="stack-form" onSubmit={submit}>
          <label>
            Current password
            <input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
          </label>
          <label>
            New password
            <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
          </label>
          <label>
            Confirm new password
            <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </label>
          {error ? <p className="form-error">{error}</p> : null}
          {notice ? <p className="form-success">{notice}</p> : null}
          <button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Change password'}
          </button>
        </form>
      </section>

      <section className="panel narrow">
        <h2>Sessions</h2>
        <p className="muted small">Admin sessions end after 8 hours, or when you close this tab.</p>
        <div className="action-row">
          <button type="button" className="danger" onClick={endAll}>
            Sign out everywhere
          </button>
        </div>
      </section>
    </div>
  )
}
