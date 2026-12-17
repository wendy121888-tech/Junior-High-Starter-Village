import type { DailyGrowthRecord, GrowthStoreV2 } from '../../types/dailyGrowth.ts'
import { requireDate } from './dateUtils.ts'

export function createEmptyGrowthStore(): GrowthStoreV2 {
  return { schemaVersion: 2, revision: 0, days: {}, customActions: [] }
}

export function createDailyGrowthRecord(date: string): DailyGrowthRecord {
  requireDate(date)
  return { date, actions: [], grades: [], emotions: [], smallProgress: [], events: [], starterEvidence: [] }
}
