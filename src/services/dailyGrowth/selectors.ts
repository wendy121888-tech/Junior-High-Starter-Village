import type { GrowthStoreV2 } from '../../types/dailyGrowth.ts'
import { requireDate } from './dateUtils.ts'
import { collections } from './validation.ts'

export function getDailyRecord(store: GrowthStoreV2, date: string) {
  requireDate(date)
  const day = store.days[date]
  return day && collections.some(key => day[key].length) ? day : undefined
}

export function selectDateRange(store: GrowthStoreV2, start: string, end: string) {
  requireDate(start)
  requireDate(end)
  if (end < start) throw new RangeError('Reversed range')
  return Object.keys(store.days).sort().flatMap(date => {
    const day = date >= start && date <= end && getDailyRecord(store, date)
    return day ? [day] : []
  })
}
