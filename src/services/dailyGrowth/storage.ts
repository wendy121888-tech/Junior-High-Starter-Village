import { GROWTH_STORAGE_KEY as key, type GrowthStoreV2 } from '../../types/dailyGrowth.ts'
import { assertGrowthStore } from './validation.ts'

export interface GrowthStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}
export type Snapshot = { revision: number; raw: string }
type Fault = 'security' | 'quota' | 'unavailable'
type ReadResult =
  | { status: 'empty' }
  | { status: 'ok'; store: GrowthStoreV2; snapshot: Snapshot }
  | { status: 'corrupt' | 'unknown-version' | Fault }

export function storageFault(error: unknown): Fault {
  const name = error && typeof error === 'object' && 'name' in error ? error.name : ''
  return name === 'SecurityError' ? 'security' : name === 'QuotaExceededError' ? 'quota' : 'unavailable'
}

export function loadGrowthStore(storage: Pick<GrowthStorage, 'getItem'>, today: string): ReadResult {
  let raw
  try {
    raw = storage.getItem(key)
  } catch (error) {
    return { status: storageFault(error) }
  }
  if (raw === null) return { status: 'empty' }
  try {
    const store: unknown = JSON.parse(raw)
    if (store && typeof store === 'object' && 'schemaVersion' in store &&
      Number.isSafeInteger(store.schemaVersion) && store.schemaVersion !== 2) {
      return { status: 'unknown-version' }
    }
    if (store && typeof store === 'object' && 'formatVersion' in store &&
      Number.isSafeInteger(store.formatVersion) && store.formatVersion !== 1) {
      return { status: 'unknown-version' }
    }
    assertGrowthStore(store, today)
    return { status: 'ok', store, snapshot: { raw, revision: store.revision } }
  } catch {
    return { status: 'corrupt' }
  }
}

type Failure = Exclude<ReadResult['status'], 'ok' | 'empty'> | 'conflict' | 'invalid' | 'unverified'
type WriteResult =
  | { status: 'verified'; snapshot: Snapshot; store: GrowthStoreV2 }
  | { status: Failure; pending: GrowthStoreV2; stage: 'prepare' | 'read' | 'write' | 'verify' }

// null expects an absent key. Verification refers only to the injected backend.
// A read/check/write sequence cannot implement atomic cross-tab compare-and-swap.
export function saveGrowthStore(storage: GrowthStorage, pending: GrowthStoreV2,
  expected: Snapshot | null, today: string, now: Date): WriteResult {
  const fail = (status: Failure, stage: 'prepare' | 'read' | 'write' | 'verify'): WriteResult =>
    ({ status, stage, pending })
  let raw
  try {
    assertGrowthStore(pending, today)
    const stamp = now.toISOString()
    const store = { ...pending, createdAt: pending.createdAt ?? stamp, updatedAt: stamp, formatVersion: 1 }
    assertGrowthStore(store, today)
    raw = JSON.stringify(store)
  } catch {
    return fail('invalid', 'prepare')
  }
  const current = loadGrowthStore(storage, today)
  if (current.status === 'ok') {
    if (!expected || current.snapshot.revision !== expected.revision || current.snapshot.raw !== expected.raw ||
      pending.revision <= expected.revision || pending.createdAt !== current.store.createdAt ||
      (current.store.updatedAt && now.toISOString() < current.store.updatedAt)) return fail('conflict', 'read')
  } else if (current.status !== 'empty') return fail(current.status, 'read')
  else if (expected !== null) return fail('conflict', 'read')
  try {
    storage.setItem(key, raw)
  } catch (error) {
    return fail(storageFault(error), 'write')
  }
  const check = loadGrowthStore(storage, today)
  if (check.status !== 'ok' || check.snapshot.raw !== raw) return fail('unverified', 'verify')
  return { ...check, status: 'verified' }
}

export function subscribeGrowthChanges(source: Pick<Window, 'addEventListener' | 'removeEventListener'>,
  notify: () => void) {
  const listener = (event: StorageEvent) => {
    if (event.key === key || event.key === null) notify()
  }
  source.addEventListener('storage', listener)
  return () => source.removeEventListener('storage', listener)
}
