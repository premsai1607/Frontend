const LABELS = {
  ACTIVE: 'Active',
  SUSPENDED: 'Suspended',
  OPEN: 'Open',
  RESOLVED: 'Resolved',
  DISMISSED: 'Dismissed',
}

/** Status is always shown as text, never by color alone. */
export default function StatusBadge({ status }) {
  return <span className={`badge badge-${String(status).toLowerCase()}`}>{LABELS[status] || status}</span>
}
