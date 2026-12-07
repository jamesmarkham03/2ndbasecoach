import { useState } from 'react'
import { WeighInDayForm } from '../components/weighins/WeighInDayForm'
import { formatDate, playerName } from '../lib/format'
import type { Player, Team, WeighIn } from '../lib/supabase'
import { oldestTeamFirst } from '../lib/testing'
import { useWeighInDay } from '../lib/useWeighInDay'
import { formatChange, formatLb, parseWeight } from '../lib/weighIns'

type Props = { dayId: string; players: Player[]; teams: Team[]; onBack: () => void }

export function WeighInDayDetail({ dayId, players, teams, onBack }: Props) {
  const api = useWeighInDay(dayId)
  const [search, setSearch] = useState('')
  const [settings, setSettings] = useState(false)
  const [typedName, setTypedName] = useState('')

  const back = (
    <button className="btn-link back" onClick={onBack}>
      ‹ All weigh-ins
    </button>
  )
  if (!api.day) return <div>{back}{api.error ? <p className="msg msg-error">{api.error}</p> : <p className="subtitle">Loading…</p>}</div>

  const day = api.day
  const rowByPlayer = new Map(api.rows.map((r) => [r.player_id, r]))
  const teamName = (p: Player) => teams.find((t) => t.id === p.team_id)?.name ?? teams.find((t) => t.id === p.lesson_team_id)?.name ?? null

  // On the list = on one of the day's teams, or added by hand (has a row). Archived players stay off unless already weighed.
  const onList = players.filter(
    (p) => rowByPlayer.has(p.id) || (p.active && (day.team_ids.includes(p.team_id ?? '') || day.team_ids.includes(p.lesson_team_id ?? ''))),
  )
  const groups = [...new Set(onList.map((p) => teamName(p) ?? 'No team'))].sort(oldestTeamFirst)
  const weighed = onList.filter((p) => rowByPlayer.get(p.id)?.weight_lb != null).length

  const term = search.trim().toLowerCase()
  const matches = term === '' ? [] : players.filter((p) => p.active && !onList.some((o) => o.id === p.id) && playerName(p).toLowerCase().includes(term)).slice(0, 8)

  function removeAdded(player: Player, row: WeighIn) {
    const detail = row.weight_lb != null ? ` This erases their ${formatLb(row.weight_lb)} from today.` : ''
    if (window.confirm(`Take ${playerName(player)} off this day?${detail}`)) void api.removeRow(row)
  }

  async function deleteForGood() {
    if (await api.deleteDay()) onBack()
  }

  return (
    <div>
      {back}
      <section className="card player-header">
        <div>
          <h2>{day.name}</h2>
          <p className="subtitle">
            {formatDate(day.held_on)} · {weighed} of {onList.length} weighed
          </p>
        </div>
        <button className="btn btn-secondary" onClick={() => setSettings(!settings)} aria-pressed={settings}>
          {settings ? 'Done' : 'Settings'}
        </button>
      </section>

      {api.error && <p className="msg msg-error">{api.error}</p>}

      {settings ? (
        <>
          <section className="card">
            <h2>Settings</h2>
            <WeighInDayForm key={day.id} teams={teams} existing={{ name: day.name, held_on: day.held_on, team_ids: day.team_ids }} submitLabel="Save settings" onSubmit={(v) => void api.saveDay(v)} />
          </section>
          <section className="card danger-card">
            <h3>Delete this day</h3>
            <p>This erases every weight recorded on this day. Players are not affected. It can’t be undone.</p>
            <label>
              <span>
                Type <strong>{day.name}</strong> to confirm
              </span>
              <input value={typedName} onChange={(e) => setTypedName(e.target.value)} autoCapitalize="off" autoComplete="off" />
            </label>
            <button className="btn btn-danger" disabled={typedName.trim().toLowerCase() !== day.name.trim().toLowerCase()} onClick={deleteForGood}>
              Delete day
            </button>
          </section>
        </>
      ) : (
        <section className="card">
          <div className="row toolbar">
            <input className="grow" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Add a player from another team" aria-label="Add a player from another team" autoComplete="off" />
          </div>
          {term && (
            <ul className="roster">
              {matches.map((p) => (
                <li key={p.id}>
                  <button
                    className="roster-row"
                    onClick={async () => {
                      if (await api.addPlayer(p, teamName(p))) setSearch('')
                    }}
                  >
                    <span className="roster-name">{playerName(p)}</span>
                    <span className="roster-meta">{teamName(p) ?? 'No team'}</span>
                    <span className="tag">+ Add</span>
                  </button>
                </li>
              ))}
              {matches.length === 0 && <li className="subtitle">Nobody else by that name.</li>}
            </ul>
          )}
          {day.team_ids.length === 0 && onList.length === 0 && !term && <p className="subtitle">No teams picked for this day. Add some in Settings, or search for a player above.</p>}

          {groups.map((group) => (
            <div key={group}>
              <h3 className="section-label">{group}</h3>
              <ul className="roster">
                {onList
                  .filter((p) => (teamName(p) ?? 'No team') === group)
                  .map((player) => {
                    const row = rowByPlayer.get(player.id)
                    const prev = api.earlier.get(player.id)
                    // Added by hand = their team isn't one of the day's teams.
                    const addedByHand = !!row && !day.team_ids.includes(player.team_id ?? '') && !day.team_ids.includes(player.lesson_team_id ?? '')
                    return (
                      <li key={player.id} className="checkin-row">
                        <div className="checkin-main">
                          <span className="roster-name">{playerName(player)}</span>
                          <WeightBox key={`${row?.weight_lb ?? ''}`} initial={row?.weight_lb ?? null} onSave={(w) => api.saveWeight(player, row?.team_name ?? teamName(player), w)} />
                          <span className="roster-meta">lb</span>
                          {addedByHand && row && (
                            <button className="btn-icon" onClick={() => removeAdded(player, row)} aria-label={`Take ${playerName(player)} off this day`}>
                              ✕
                            </button>
                          )}
                        </div>
                        {prev && (
                          <p className="subtitle">
                            Last: {formatLb(prev.weight)} ({formatDate(prev.held_on, false)})
                            {row?.weight_lb != null && ` · ${formatChange(row.weight_lb - prev.weight)}`}
                          </p>
                        )}
                      </li>
                    )
                  })}
              </ul>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}

function WeightBox({ initial, onSave }: { initial: number | null; onSave: (w: number | null) => Promise<boolean> }) {
  const [text, setText] = useState(initial === null ? '' : initial.toFixed(1))
  const [bad, setBad] = useState(false)
  async function commit() {
    const w = parseWeight(text)
    if (w === undefined) return setBad(true)
    setBad(false)
    if (w === initial) return
    if (!(await onSave(w))) setText(initial === null ? '' : initial.toFixed(1))
  }
  return (
    <input
      className="number-input"
      inputMode="decimal"
      autoComplete="off"
      placeholder="—"
      aria-label="Weight in pounds"
      aria-invalid={bad}
      style={bad ? { borderColor: 'var(--bad)' } : undefined}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
    />
  )
}
