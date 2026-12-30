import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listReports, updateReport } from '../../api/dashboard'
import Pagination from '../../components/Pagination'
import StatusBadge from '../../components/StatusBadge'
import { formatDate, REPORT_REASONS } from '../../utils/format'

const PAGE_SIZE = 20
const FILTERS = ['OPEN', 'RESOLVED', 'DISMISSED', 'ALL']

export default function ReportsPage() {
  const [status, setStatus] = useState('OPEN')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [notes, setNotes] = useState({})
  const [busyId, setBusyId] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    listReports({ status, page, pageSize: PAGE_SIZE })
      .then((result) => {
        if (!active) return
        setData(result)
        setError('')
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load reports')
      })
    return () => {
      active = false
    }
  }, [status, page, reloadKey])

  const decide = async (report, nextStatus) => {
    setBusyId(report.id)
    setError('')
    try {
      await updateReport(report.id, { status: nextStatus, adminNote: notes[report.id] || report.adminNote || undefined })
      setReloadKey((key) => key + 1)
    } catch (err) {
      setError(err.message || 'Could not update the report')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="date-label">Trust & safety</p>
          <h1>Reports</h1>
          <p className="muted">People reported by app users. Review, then suspend from the user page if needed.</p>
        </div>
      </header>

      <div className="toolbar segmented" role="tablist" aria-label="Report status">
        {FILTERS.map((filter) => (
          <button
            key={filter}
            type="button"
            role="tab"
            aria-selected={status === filter}
            className={status === filter ? 'active' : ''}
            onClick={() => {
              setStatus(filter)
              setPage(1)
            }}
          >
            {filter === 'ALL' ? 'All' : filter.charAt(0) + filter.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {error ? <p className="form-error">{error}</p> : null}

      <section className="panel">
        {data?.items?.length ? (
          <ul className="report-list">
            {data.items.map((report) => (
              <li key={report.id}>
                <div className="report-top">
                  <strong>{REPORT_REASONS[report.reason] || report.reason}</strong>
                  <StatusBadge status={report.status} />
                </div>
                <p>
                  <Link to={`/users/${report.reported.id}`}>
                    {report.reported.name} (@{report.reported.username})
                  </Link>{' '}
                  <StatusBadge status={report.reported.status} />
                </p>
                {report.details ? <blockquote>{report.details}</blockquote> : null}
                <small>
                  Reported {report.reporter ? `by @${report.reporter.username}` : 'by a deleted account'} ·{' '}
                  {formatDate(report.createdAt, true)}
                  {report.resolvedAt ? ` · closed ${formatDate(report.resolvedAt, true)}` : ''}
                </small>
                {report.adminNote ? <p className="muted small">Note: {report.adminNote}</p> : null}
                {report.status === 'OPEN' ? (
                  <div className="action-row">
                    <input
                      placeholder="Note for the record (optional)"
                      value={notes[report.id] || ''}
                      maxLength={1000}
                      onChange={(event) => setNotes((current) => ({ ...current, [report.id]: event.target.value }))}
                      aria-label="Admin note"
                    />
                    <button type="button" className="ghost" disabled={busyId === report.id} onClick={() => decide(report, 'DISMISSED')}>
                      Dismiss
                    </button>
                    <button type="button" className="primary" disabled={busyId === report.id} onClick={() => decide(report, 'RESOLVED')}>
                      Mark resolved
                    </button>
                  </div>
                ) : (
                  <div className="action-row">
                    <button type="button" className="ghost" disabled={busyId === report.id} onClick={() => decide(report, 'OPEN')}>
                      Reopen
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">{data ? 'Nothing here.' : 'Loading reports…'}</p>
        )}
        {data ? <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} /> : null}
      </section>
    </div>
  )
}
