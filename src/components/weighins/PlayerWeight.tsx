import { useEffect, useState } from 'react'
import { formatChange, formatLb, loadWeighHistory } from '../../lib/weighIns'
import { formatDate } from '../../lib/format'
import { LineChart } from '../LineChart'

type Point = { id: string; value: number; recorded_on: string; created_at: string }

/** A player's weight over the weigh-in days. Shows nothing until they've been weighed. */
export function PlayerWeight({ playerId }: { playerId: string }) {
  const [points, setPoints] = useState<Point[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    loadWeighHistory(playerId)
      .then((h) => {
        if (cancelled) return
        const dateOf = new Map(h.days.map((d) => [d.id, d.held_on]))
        setPoints(
          h.rows
            .filter((r) => r.weight_lb !== null && dateOf.has(r.day_id))
            .map((r) => ({ id: r.id, value: r.weight_lb!, recorded_on: dateOf.get(r.day_id)!, created_at: r.created_at }))
            .sort((a, b) => a.recorded_on.localeCompare(b.recorded_on)),
        )
      })
      .catch((e: Error) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [playerId])

  if (error) return <p className="msg msg-error">Couldn’t load weights: {error}</p>
  if (!points || points.length === 0) return null
  const first = points[0]
  const last = points[points.length - 1]

  return (
    <section className="card metric-card">
      <h3>Weight</h3>
      <div className="stats testing-stats">
        <div className="stat">
          <span className="stat-label">Latest</span>
          <span className="stat-value">{formatLb(last.value)}</span>
          <span className="stat-sub">{formatDate(last.recorded_on)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Change</span>
          <span className="stat-value">{points.length > 1 ? formatChange(last.value - first.value) : '—'}</span>
          <span className="stat-sub">since {formatDate(first.recorded_on, false)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Weigh-ins</span>
          <span className="stat-value">{points.length}</span>
        </div>
      </div>
      <LineChart rows={points} metric={{ name: 'Weight (lb)', decimals: 1 }} />
    </section>
  )
}
