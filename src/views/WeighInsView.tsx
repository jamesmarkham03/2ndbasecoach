import { useEffect, useState } from 'react'
import { WeighInDayForm, type WeighInDayValues } from '../components/weighins/WeighInDayForm'
import { WeightProgress } from '../components/weighins/WeightProgress'
import { formatDate } from '../lib/format'
import { supabase, type Player, type Team, type WeighInDay } from '../lib/supabase'

type Props = { players: Player[]; teams: Team[]; onOpenDay: (id: string) => void }

export function WeighInsView({ players, teams, onOpenDay }: Props) {
  const [days, setDays] = useState<WeighInDay[] | null>(null)
  const [creating, setCreating] = useState(false)
  const [tab, setTab] = useState<'days' | 'progress'>('days')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    supabase
      .from('weigh_in_days')
      .select('*')
      .order('held_on', { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) setError(`Couldn’t load weigh-ins: ${error.message}`)
        setDays(data ?? [])
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function create(values: WeighInDayValues) {
    setError(null)
    const { data, error } = await supabase.from('weigh_in_days').insert(values).select().single()
    if (error) return setError(`Not saved: ${error.message}`)
    onOpenDay(data.id)
  }

  if (creating) {
    return (
      <section className="card">
        <h2>New weigh-in day</h2>
        {error && <p className="msg msg-error">{error}</p>}
        <WeighInDayForm teams={teams} submitLabel="Start weigh-in" onSubmit={create} onCancel={() => setCreating(false)} />
      </section>
    )
  }

  return (
    <div>
      <div className="row toolbar">
        <button className="btn" onClick={() => setCreating(true)}>
          + New weigh-in day
        </button>
      </div>
      <div className="chips day-tabs" role="tablist" aria-label="Weigh-in sections">
        <button role="tab" aria-selected={tab === 'days'} className={tab === 'days' ? 'chip chip-on' : 'chip'} onClick={() => setTab('days')}>
          Days
        </button>
        <button role="tab" aria-selected={tab === 'progress'} className={tab === 'progress' ? 'chip chip-on' : 'chip'} onClick={() => setTab('progress')}>
          Progress
        </button>
      </div>
      {error && <p className="msg msg-error">{error}</p>}

      {tab === 'progress' && <WeightProgress players={players} teams={teams} />}
      {tab === 'days' && days === null && !error && <p className="subtitle">Loading…</p>}
      {tab === 'days' && days?.length === 0 && (
        <div className="card empty">
          <p>No weigh-in days yet. Start one to record weights.</p>
        </div>
      )}
      {tab === 'days' && days && days.length > 0 && (
        <section className="card">
          <ul className="roster">
            {days.map((d) => (
              <li key={d.id}>
                <button className="roster-row" onClick={() => onOpenDay(d.id)}>
                  <span className="roster-name">{d.name}</span>
                  <span className="roster-meta">{formatDate(d.held_on)}</span>
                  <span className="chevron" aria-hidden="true">
                    ›
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
