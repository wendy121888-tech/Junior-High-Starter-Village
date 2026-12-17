import type { Collection, CustomAction, DailyItems, GrowthStoreV2 } from '../../types/dailyGrowth.ts'
import { requireDate } from './dateUtils.ts'
import { createDailyGrowthRecord } from './factory.ts'
import { assertGrowthStore, collections } from './validation.ts'

function finish(store: GrowthStoreV2, today: string) {
  const next = { ...store, revision: store.revision + 1 }
  assertGrowthStore(next, today)
  return next
}

export function upsertCustomAction(store: GrowthStoreV2, today: string, action: CustomAction) {
  const customActions = store.customActions.filter(item => item.id !== action.id)
  return finish({ ...store, customActions: [...customActions, structuredClone(action)] }, today)
}

type Change<K extends Collection> =
  | { op: 'put'; item: DailyItems[K] }
  | { op: 'remove'; id: string }
  | { op: 'move'; id: string; to: string }

// One validated revision per operation, including moves between two dates.
export function updateDay<K extends Collection>(
  store: GrowthStoreV2, today: string, date: string, kind: K, change: Change<NoInfer<K>>,
): GrowthStoreV2 {
  requireDate(date)
  requireDate(today)
  if (!collections.includes(kind)) throw new TypeError('Invalid collection')
  const days = { ...store.days }
  const day = days[date] ?? createDailyGrowthRecord(date)
  const rows = day[kind] as DailyItems[K][]
  const id = change.op === 'put' ? change.item.id : change.id
  const index = rows.findIndex(row => row.id === id)
  const remaining = rows.filter(row => row.id !== id)
  if (change.op === 'put') {
    remaining.splice(index < 0 ? remaining.length : index, 0, structuredClone(change.item))
  } else {
    if (index < 0) throw new RangeError('Missing item')
    if (change.op === 'move') {
      requireDate(change.to)
      if (change.to === date) return store
      const target = days[change.to] ?? createDailyGrowthRecord(change.to)
      if (target[kind].some(row => row.id === id)) throw new RangeError('Destination conflict')
      days[change.to] = { ...target, [kind]: [...target[kind], rows[index]] }
    } else if (change.op !== 'remove') throw new TypeError('Invalid operation')
  }
  days[date] = { ...day, [kind]: remaining }
  if (!collections.some(key => days[date][key].length)) delete days[date]
  return finish({ ...store, days }, today)
}
