import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listAuditLog } from '../../api/dashboard'
import Pagination from '../../components/Pagination'
import { formatDate } from '../../utils/format'

const PAGE_SIZE = 30

const ACTIONS = {
  'admin.login': 'Signed in',
  'admin.locked': 'Admin locked after failed sign-ins',
  'admin.password_changed': 'Changed own password',
  'admin.logout_everywhere': 'Signed out all admin sessions',
  'user.suspended': 'Suspended a user',
  'user.reactivated': 'Reactivated a user',
  'user.signed_out': 'Signed a user out everywhere',
  'user.deleted': 'Deleted a user',
  'report.updated': 'Updated a report',
  'plan.created': 'Created a plan',
  'plan.updated': 'Updated a plan',
  'plan.deleted': 'Deleted a plan',
}

function describe(details) {
  if (!details || typeof details !== 'object') return ''
  return Object.entries(details)
    .map(([key, value]) => `${key}: ${value}`)
    .join(' · ')
}

export default function ActivityPage() {
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    listAuditLog({ page, pageSize: PAGE_SIZE })
      .then((result) => {
        if (active) setData(result)
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load the activity log')
      })
    return () => {
      active = false
    }
  }, [page])

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="date-label">Accountability</p>
          <h1>Activity log</h1>
          <p className="muted">Every admin sign-in and change, newest first.</p>
        </div>
      </header>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="panel">
        {data?.items?.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Admin</th>
                  <th scope="col">Action</th>
                  <th scope="col">Details</th>
                  <th scope="col">IP</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id}>
                    <td>{formatDate(item.createdAt, true)}</td>
                    <td>{item.admin?.name || 'Removed admin'}</td>
                    <td>
                      {item.targetType === 'user' && item.action !== 'user.deleted' ? (
                        <Link to={`/users/${item.targetId}`}>{ACTIONS[item.action] || item.action}</Link>
                      ) : (
                        ACTIONS[item.action] || item.action
                      )}
                    </td>
                    <td>{describe(item.details)}</td>
                    <td>{item.ip || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">{data ? 'No activity yet.' : 'Loading…'}</p>
        )}
        {data ? <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} /> : null}
      </section>
    </div>
  )
}
