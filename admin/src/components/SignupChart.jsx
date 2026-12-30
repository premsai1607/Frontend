const dayLabel = (day) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** New signups per day (UTC) for the last 14 days. One series, so no legend. */
export default function SignupChart({ days }) {
  if (!days?.length) return <p className="empty">Loading signups…</p>
  const max = Math.max(1, ...days.map((day) => day.count))
  const total = days.reduce((sum, day) => sum + day.count, 0)

  return (
    <figure className="chart">
      <figcaption className="chart-caption">
        <strong>{total}</strong> signups in the last 14 days
      </figcaption>
      <div className="chart-plot" aria-hidden="true">
        <span className="chart-max">{max}</span>
        <div className="chart-bars">
          {days.map((day) => (
            <div key={day.day} className="chart-col" tabIndex={0}>
              <div className="chart-bar" style={{ height: `${(day.count / max) * 100}%` }} />
              <span className="chart-tip">
                {dayLabel(day.day)}: <b>{day.count}</b>
              </span>
            </div>
          ))}
        </div>
        <div className="chart-axis">
          <span>{dayLabel(days[0].day)}</span>
          <span>{dayLabel(days.at(-1).day)}</span>
        </div>
      </div>
      <table className="visually-hidden">
        <caption>Signups per day</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Signups</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.day}>
              <td>{dayLabel(day.day)}</td>
              <td>{day.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
