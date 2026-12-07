import { supabase, type WeighIn, type WeighInDay } from './supabase'

// Supabase returns at most 1000 rows per request, and a season of weigh-ins for a whole program passes that. So we page.
const PAGE = 1000

export type WeighHistory = { days: WeighInDay[]; rows: WeighIn[] }

/** Every weigh-in day and every recorded weight (blank "on the list" rows are left out). */
export async function loadWeighHistory(playerId?: string): Promise<WeighHistory> {
  const d = await supabase.from('weigh_in_days').select('*').order('held_on')
  if (d.error) throw new Error(d.error.message)
  const rows: WeighIn[] = []
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from('weigh_ins').select('*').not('weight_lb', 'is', null)
    if (playerId) q = q.eq('player_id', playerId)
    const res = await q.order('id').range(from, from + PAGE - 1)
    if (res.error) throw new Error(res.error.message)
    rows.push(...res.data)
    if (res.data.length < PAGE) break
  }
  return { days: d.data, rows }
}

export const formatLb = (n: number) => `${n.toFixed(1)} lb`

/** "+2.4 lb", "−1.0 lb", "no change". */
export function formatChange(diff: number): string {
  const rounded = Math.round(diff * 10) / 10
  if (rounded === 0) return 'no change'
  return `${rounded > 0 ? '+' : '−'}${Math.abs(rounded).toFixed(1)} lb`
}

/** A weight box accepts "142", "142.5" or "142,5". Returns null for blank, undefined for nonsense. */
export function parseWeight(text: string): number | null | undefined {
  const t = text.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  if (!Number.isFinite(n) || n < 20 || n > 500) return undefined
  return Math.round(n * 10) / 10
}
