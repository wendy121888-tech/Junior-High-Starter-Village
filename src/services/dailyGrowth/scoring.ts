import type { GrowthStoreV2 } from '../../types/dailyGrowth.ts'
import type { RadarDimensionKey } from '../../types/village.ts'
import { getDailyRecord } from './selectors.ts'

export interface Credit {
  key: string
  dimension: RadarDimensionKey
  scoringVersion: number
}

export function selectScorableActions(store: GrowthStoreV2, date: string): Credit[] | undefined {
  const day = getDailyRecord(store, date)
  if (!day) return undefined
  const credits = new Map<string, Credit>()
  for (const action of day.actions) {
    if (!action.completed) continue
    const id = action.creditId ?? action.id
    const key = date + ':action:' + id
    const prior = credits.get(key)
    if (prior && (prior.dimension !== action.dimension || prior.scoringVersion !== action.scoringVersion)) {
      throw new RangeError('Inconsistent credit metadata')
    }
    credits.set(key, { key, dimension: action.dimension, scoringVersion: action.scoringVersion })
  }
  for (const entry of day.smallProgress) {
    if (entry.linkedActionId !== undefined || entry.legacyId !== undefined) continue
    const key = date + ':progress:' + entry.id
    credits.set(key, { key, dimension: entry.dimension, scoringVersion: entry.scoringVersion })
  }
  return credits.size ? [...credits.values()] : undefined
}
