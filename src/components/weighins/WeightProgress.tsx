import { useEffect, useState } from 'react'
import { formatDate, playerName } from '../../lib/format'
import type { Player, Team } from '../../lib/supabase'
import { formatChange, formatLb, loadWeighHistory, type WeighHistory } from '../../lib/weighIns'
import { LineChart } from '../LineChart'

const METRIC = { name: 'Weight (lb)', decimals: 1 }

type Props = { players: Player[]; teams: Team[] }

/** The offseason picture: a team's average weight over the weigh-in days, and each kid's own line. */
export function WeightProgress({ players, teams }: Props) {
  const [history, setHistory] = useState<WeighHistory | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [teamId, setTeamId] = useState<string>('all')
  const [openId, setOpenId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    loadWeighHistory()
      .then((h) => !cancelled && setHistory(h))
      .catch((e: Error) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [])

  if (error) return <p className="msg msg-error">Couldn’t load weights: {error}</p>
  if (!history) return <p className="subtitle">Loading…</p>
  if (history.rows.length === 0) {
    return (
      <div className="card empty">
        <p>No weights recorded yet. Charts show up after the first weigh-in.</p>
      </div>
    )
  }

  const dateOf = new Map(history.days.map((d) => [d.id, d.held_on]))
  const inGroup = (p: Player) => teamId === 'all' || p.team_id === teamId || p.lesson_team_id === teamId
  const group = players.filter(inGroup)
  const groupIds = new Set(group.map((p) => p.id))

  // Average of the kids weighed on each day. Days with nobody from this group are skipped.
  const byDay = new Map<string, number[]>()
  for (const r of history.rows) {
    if (!groupIds.has(r.player_id) || r.weight_lb === null) continue
    byDay.set(r.day_id, [...(byDay.get(r.day_id) ?? []), r.weight_lb])
  }
  const averages = [...byDay.entries()]
    .filter(([dayId]) => dateOf.has(dayId))
    .map(([dayId, ws]) => ({ id: dayId, value: ws.reduce((a, b) => a + b, 0) / ws.length, recorded_on: dateOf.get(dayId)!, created_at: dateOf.get(dayId)! }))
    .sort((a, b) => a.recorded_on.localeCompare(b.recorded_on))

  const lines = group
    .map((p) => {
      const pts = history.rows
        .filter((r) => r.player_id === p.id && r.weight_lb !== null && dateOf.has(r.day_id))
        .map((r) => ({ id: r.id, value: r.weight_lb!, recorded_on: dateOf.get(r.day_id)!, created_at: r.created_at }))
        .sort((a, b) => a.recorded_on.localeCompare(b.recorded_on))
      return { player: p, pts }
    })
    .filter((l) => l.pts.length > 0)
    .sort((a, b) => playerName(a.player).localeCompare(playerName(b.player)))

  const shownTeams = teams.filter((t) => players.some((p) => (p.team_id === t.id || p.lesson_team_id === t.id) && history.rows.some((r) => r.player_id === p.id)))

  return (
    <div>
      <section className="card metric-card">
        <div className="chips" role="group" aria-label="Which kids">
          <button className={teamId === 'all' ? 'chip chip-on' : 'chip'} aria-pressed={teamId === 'all'} onClick={() => setTeamId('all')}>
            Everyone
          </button>
          {shownTeams.map((t) => (
            <button key={t.id} className={teamId === t.id ? 'chip chip-on' : 'chip'} aria-pressed={teamId === t.id} onClick={() => setTeamId(t.id)}>
              {t.name}
            </button>
          ))}
        </div>
        <h3 className="section-label">Average weight</h3>
        {averages.length > 0 ? <LineChart rows={averages} metric={METRIC} /> : <p className="subtitle">Nobody on this team has been weighed yet.</p>}
        <p className="subtitle">Average of the kids weighed each day.</p>
      </section>

      {lines.length > 0 && (
        <section className="card">
          <h3 className="section-label">Players ({lines.length})</h3>
          <ul className="roster">
            {lines.map(({ player, pts }) => {
              const first = pts[0]
              const last = pts[pts.length - 1]
              const open = openId === player.id
              return (
                <li key={player.id}>
                  <button className="roster-row" aria-expanded={open} onClick={() => setOpenId(open ? null : player.id)}>
                    <span className="roster-name">{playerName(player)}</span>
                    <span className="roster-meta">
                      {formatLb(last.value)}
                      {pts.length > 1 && ` · ${formatChange(last.value - first.value)} since ${formatDate(first.recorded_on, false)}`}
                    </span>
                    <span className="chevron" aria-hidden="true">
                      {open ? '⌄' : '›'}
                    </span>
                  </button>
                  {open && <LineChart rows={pts} metric={METRIC} />}
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
