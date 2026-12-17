import { updateDay } from './operations.ts'
import type { CalendarEvent, GrowthStoreV2 as Store } from '../../types/dailyGrowth.ts'
import { getLocalDateKey, requireDate } from './dateUtils.ts'
import { createEmptyGrowthStore } from './factory.ts'
import { readLegacy, type LegacyInput } from './legacyAdapter.ts'
import { previewMigration } from './migration.ts'
import { loadGrowthStore, saveGrowthStore, type Snapshot, type GrowthStorage } from './storage.ts'
import { checkCredits } from './compatibility.ts'

type Status = 'initializing' | 'ready' | 'migration-preview' | 'pending-save' |
  'recovery-required' | 'storage-unavailable' | 'conflict'
interface State {
  status: Status
  todayDate: string
  selectedDate: string
  confirmed?: Store
  snapshot?: Snapshot
  pending?: Store
  source?: LegacyInput
  preview?: Extract<ReturnType<typeof previewMigration>, { status: 'ready' }>
  reason?: string
  verifyRaw?: string
}

export function createController(db: GrowthStorage, clock: () => Date) {
  const date = () => getLocalDateKey(clock())
  const today = date()
  let state: State = { status: 'initializing', todayDate: today, selectedDate: today }
  const listeners = new Set<() => void>()
  const publish = (next: State) => {
    state = next
    listeners.forEach(listener => listener())
  }
  const fail = (reason: string) => publish({ ...state, reason, status:
    reason === 'conflict' ? 'conflict' : ['security','unavailable'].includes(reason) ? 'storage-unavailable' :
      reason === 'quota' && state.pending ? 'pending-save' : 'recovery-required' })

  function accept(store: Store, snapshot: Snapshot) {
    try { checkCredits(store) } catch { fail('credits'); return }
    publish({ status: 'ready', todayDate: state.todayDate, selectedDate: state.selectedDate,
      confirmed: store, snapshot })
  }

  function initialize() {
    if (state.pending) return
    const result = loadGrowthStore(db, date())
    if (result.status === 'ok') return accept(result.store, result.snapshot)
    if (result.status !== 'empty') return fail(result.status)
    if (state.snapshot) return fail('cleared')
    const source = readLegacy(db)
    if (source.status !== 'read') return fail(source.status)
    const preview = previewMigration(source.input, date())
    const base = { todayDate: state.todayDate, selectedDate: state.selectedDate, source: source.input }
    if (preview.status === 'empty') publish({ ...base, status: 'ready' })
    else if (preview.status === 'ready') publish({ ...base, status: 'migration-preview', preview })
    else fail('legacy')
  }

  function persist(candidate: Store) {
    const now = clock()
    publish({ ...state, pending: candidate, status: 'pending-save', reason: undefined })
    if (!state.snapshot) {
      const result = readLegacy(db)
      if (result.status !== 'read') return fail(result.status)
      if (JSON.stringify(result.input) !== JSON.stringify(state.source)) {
        if (state.preview) {
          publish({ ...state, pending: undefined })
          initialize()
          if (state.status === 'migration-preview') publish({ ...state, reason: 'changed' })
          return
        }
        return fail('conflict')
      }
    }
    const result = saveGrowthStore(db, candidate, state.snapshot ?? null, getLocalDateKey(now), now)
    if (result.status === 'verified') return accept(result.store, result.snapshot)
    if (result.status === 'unverified') {
      const stamp = now.toISOString()
      const verifyRaw = JSON.stringify({ ...candidate, createdAt: candidate.createdAt ?? stamp,
        updatedAt: stamp, formatVersion: 1 })
      publish({ ...state, verifyRaw, status: 'recovery-required', reason: 'unverified' })
      return
    }
    fail(result.status)
  }

  function retry() {
    if (!state.pending) return initialize()
    if (state.verifyRaw) {
      const result = loadGrowthStore(db, date())
      if (result.status === 'ok' && result.snapshot.raw === state.verifyRaw) accept(result.store, result.snapshot)
      else fail('unverified')
    } else if (state.status !== 'conflict') persist(state.pending)
  }

  function tick() {
    const todayDate = date()
    if (todayDate !== state.todayDate) publish({ ...state, todayDate,
      selectedDate: state.selectedDate === state.todayDate ? todayDate : state.selectedDate })
  }

  return {
    get: () => state,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } },
    initialize, retry, tick,
    select(selectedDate: string) {
      requireDate(selectedDate)
      publish({ ...state, selectedDate })
    },
    confirm() {
      if (state.status === 'migration-preview' && state.preview) persist(state.preview.store)
    },
    edit(change: (store: Store, today: string) => Store) {
      if (state.status !== 'ready') return false
      tick()
      const base = state.confirmed ?? createEmptyGrowthStore()
      let next: Store
      try {
        next = change(base, state.todayDate)
        checkCredits(next)
      } catch { fail('invalid'); return false }
      if (next !== base) persist(next)
      return true
    },
    external() {
      if (state.verifyRaw) return retry()
      if (state.pending) return fail('conflict')
      initialize()
    },
    discard(confirmed: boolean) {
      if (!confirmed || !state.pending) return
      publish({ ...state, pending: undefined, verifyRaw: undefined, status: 'initializing' })
      initialize()
    },
  }
}

export interface EventDraft {
  date: string
  original?: CalendarEvent
}

// Build a single candidate. The controller persists only the final result.
export function changeEvent(store: Store, today: string, draft: EventDraft, target: string,
  item: CalendarEvent | null): Store {
  requireDate(draft.date)
  requireDate(target)
  const original = draft.original
  if (original) {
    const saved = store.days[draft.date]?.events.find(event => event.id === original.id)
    if (!saved || JSON.stringify(saved) !== JSON.stringify(original) || (item && item.id !== original.id))
      throw new RangeError('Event changed')
    if (!item) return updateDay(store, today, draft.date, 'events', { op: 'remove', id: original.id })
  }
  if (!item) throw new RangeError('Missing event')
  if ((!original || draft.date !== target) && store.days[target]?.events.some(event => event.id === item.id))
    throw new RangeError('Destination conflict')
  const candidate = original && draft.date !== target
    ? updateDay(store, today, draft.date, 'events', { op: 'move', id: item.id, to: target })
    : store
  return updateDay(candidate, today, target, 'events', { op: 'put', item })
}
