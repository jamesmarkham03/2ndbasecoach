import { useState, type FormEvent } from 'react'
import { todayLocal } from '../../lib/format'
import type { Team } from '../../lib/supabase'

export type WeighInDayValues = { name: string; held_on: string; team_ids: string[] }

type Props = {
  teams: Team[]
  existing?: WeighInDayValues
  submitLabel: string
  onSubmit: (values: WeighInDayValues) => void
  onCancel?: () => void
}

export function WeighInDayForm({ teams, existing, submitLabel, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(existing?.name ?? 'Weigh-in')
  const [heldOn, setHeldOn] = useState(existing?.held_on ?? todayLocal())
  const [teamIds, setTeamIds] = useState<string[]>(existing?.team_ids ?? [])
  const regular = teams.filter((t) => !t.is_private_lessons)
  const allPicked = regular.length > 0 && regular.every((t) => teamIds.includes(t.id))
  const toggle = (id: string) => setTeamIds(teamIds.includes(id) ? teamIds.filter((x) => x !== id) : [...teamIds, id])

  function submit(e: FormEvent) {
    e.preventDefault()
    onSubmit({ name: name.trim(), held_on: heldOn, team_ids: teamIds })
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="form-grid">
        <label>
          Name
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Date
          <input required type="date" value={heldOn} onChange={(e) => setHeldOn(e.target.value)} />
        </label>
      </div>
      <div>
        <h3 className="section-label">Teams weighed this day</h3>
        <div className="chips">
          <button type="button" className={allPicked ? 'chip chip-on' : 'chip'} aria-pressed={allPicked} onClick={() => setTeamIds(allPicked ? [] : regular.map((t) => t.id))}>
            All
          </button>
          {teams.map((t) => (
            <button key={t.id} type="button" className={teamIds.includes(t.id) ? 'chip chip-on' : 'chip'} aria-pressed={teamIds.includes(t.id)} onClick={() => toggle(t.id)}>
              {t.name}
            </button>
          ))}
        </div>
        <p className="subtitle">Kids from other teams can be added on the day itself.</p>
      </div>
      <div className="row">
        <button className="btn" type="submit" disabled={name.trim() === '' || heldOn === ''}>
          {submitLabel}
        </button>
        {onCancel && (
          <button className="btn btn-secondary" type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
