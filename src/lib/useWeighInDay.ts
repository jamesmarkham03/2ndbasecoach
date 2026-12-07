import { useCallback, useEffect, useState } from 'react'
import { loadWeighHistory } from './weighIns'
import { supabase, type Player, type WeighIn, type WeighInDay } from './supabase'

/** One weigh-in day, its rows, and each player's most recent earlier weight (to show the change). */
export function useWeighInDay(dayId: string) {
  const [day, setDay] = useState<WeighInDay | null>(null)
  const [rows, setRows] = useState<WeighIn[]>([])
  const [earlier, setEarlier] = useState<Map<string, { weight: number; held_on: string }>>(new Map())
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const [d, r, history] = await Promise.all([
        supabase.from('weigh_in_days').select('*').eq('id', dayId).single(),
        supabase.from('weigh_ins').select('*').eq('day_id', dayId),
        loadWeighHistory(),
      ])
      if (d.error || r.error) throw new Error((d.error ?? r.error)!.message)
      const dateOf = new Map(history.days.map((x) => [x.id, x.held_on]))
      const prev = new Map<string, { weight: number; held_on: string }>()
      for (const w of history.rows) {
        const date = dateOf.get(w.day_id)
        if (!date || w.day_id === dayId || date > d.data.held_on || w.weight_lb === null) continue
        const have = prev.get(w.player_id)
        if (!have || date > have.held_on) prev.set(w.player_id, { weight: w.weight_lb, held_on: date })
      }
      return { day: d.data, rows: r.data, prev }
    }
    load()
      .then((out) => {
        if (cancelled) return
        setDay(out.day)
        setRows(out.rows)
        setEarlier(out.prev)
      })
      .catch((e: Error) => !cancelled && setError(`Couldn’t load this day: ${e.message}`))
    return () => {
      cancelled = true
    }
  }, [dayId])

  /** Saves one player's weight (null clears it). Creates the row if the player was only on the day through their team. */
  async function saveWeight(player: Player, teamName: string | null, weight: number | null): Promise<boolean> {
    if (!day) return false
    setError(null)
    const res = await supabase
      .from('weigh_ins')
      .upsert({ day_id: day.id, player_id: player.id, weight_lb: weight, team_name: teamName }, { onConflict: 'day_id,player_id' })
      .select()
      .single()
    if (res.error) {
      setError(`Not saved: ${res.error.message}`)
      return false
    }
    setRows((prev) => [...prev.filter((r) => r.player_id !== player.id), res.data])
    return true
  }

  /** Puts a player from another team on this day's list, without a weight yet. */
  const addPlayer = (player: Player, teamName: string | null) => saveWeight(player, teamName, null)

  async function removeRow(row: WeighIn) {
    setError(null)
    const res = await supabase.from('weigh_ins').delete().eq('id', row.id)
    if (res.error) return setError(`Not removed: ${res.error.message}`)
    setRows((prev) => prev.filter((r) => r.id !== row.id))
  }

  async function saveDay(patch: { name: string; held_on: string; team_ids: string[] }): Promise<boolean> {
    if (!day) return false
    setError(null)
    const res = await supabase.from('weigh_in_days').update(patch).eq('id', day.id).select().single()
    if (res.error) {
      setError(`Not saved: ${res.error.message}`)
      return false
    }
    setDay(res.data)
    return true
  }

  async function deleteDay(): Promise<boolean> {
    if (!day) return false
    const res = await supabase.from('weigh_in_days').delete().eq('id', day.id)
    if (res.error) {
      setError(`Not deleted: ${res.error.message}`)
      return false
    }
    return true
  }

  const clearError = useCallback(() => setError(null), [])
  return { day, rows, earlier, error, clearError, saveWeight, addPlayer, removeRow, saveDay, deleteDay }
}
