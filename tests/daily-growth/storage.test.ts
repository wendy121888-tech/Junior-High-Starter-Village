import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../../src/services/dailyGrowth/index.ts'
import { Memory, now, today } from './fixtures.ts'

const key = g.GROWTH_STORAGE_KEY
const empty = g.createEmptyGrowthStore()
const save = (db: g.GrowthStorage, store = empty, expected: g.Snapshot | null = null) =>
  g.saveGrowthStore(db, store, expected, today, now)

test('injected storage: no automatic IO, empty, verified roundtrip, operation timestamps', () => {
  const db = new Memory()
  assert.deepEqual(db.reads, [])
  assert.equal(g.loadGrowthStore(db, today).status, 'empty')
  const write = save(db)
  assert.equal(write.status, 'verified')
  const read = g.loadGrowthStore(db, today)
  assert.equal(read.status, 'ok')
  assert.deepEqual(write.store, read.store)
  assert.equal(read.store.createdAt, now.toISOString())
  assert.equal(read.store.formatVersion, 1)
  assert.deepEqual(read.store.days, {})
  assert.equal(empty.createdAt, undefined)
})

for (const [status, raw] of [
  ['corrupt', '{'], ['unknown-version', '{"schemaVersion":3}'],
  ['corrupt', '[]'], ['corrupt', JSON.stringify({ ...empty, days: [] })],
  ['corrupt', JSON.stringify(empty).replace('"days":{}','"days":{"__proto__":{}}')],
  ['corrupt', JSON.stringify({ ...empty, legacy: { constructor: {} } })],
  ['corrupt', JSON.stringify({ ...empty, customActions: [{ id: 'prototype' }] })],
  ['corrupt', JSON.stringify({ ...empty, revision: -1 })],
  ['corrupt', JSON.stringify({ ...empty, days: { [today]: { ...g.createDailyGrowthRecord(today), grades: [null] } } })],
] as const) {
  test('protect existing value ' + status + ' case ' + raw.length + '-' + raw.indexOf('days'), () => {
    const db = new Memory()
    db.data.set(key, raw)
    assert.equal(g.loadGrowthStore(db, today).status, status)
    assert.equal(save(db).status, status)
    assert.equal(db.data.get(key), raw)
    assert.equal(db.writes.length, 0)
  })
}

test('reject non-JSON, invalid numeric values and unsafe keys before writing', () => {
  const db = new Memory()
  for (const value of [NaN, Infinity, -1, 3.5, new Date(), undefined]) {
    assert.equal(save(db, { ...empty, legacy: { xp: value as number } }).status, 'invalid')
  }
  assert.equal(save(db, { ...empty, customActions: new Array(3) }).status, 'invalid')
  assert.equal(db.writes.length, 0)
})

for (const [name, status] of [['SecurityError','security'],['QuotaExceededError','quota'],['Other','unavailable']]) {
  test('read/write failure ' + name + ' returns pending and no exception text', () => {
    const fail = () => { throw Object.assign(new Error('sensitive simulation'), { name }) }
    const db = new Memory()
    db.getItem = fail
    assert.equal(g.loadGrowthStore(db, today).status, status)
    assert.equal(save(db).status, status)
    const writer = new Memory()
    writer.setItem = fail
    const result = save(writer)
    assert.deepEqual(result, { status, stage: 'write', pending: empty })
  })
}

test('verification read fails or differs, no blind retry', () => {
  for (const mismatch of [true, false]) {
    const db = new Memory()
    db.getItem = () => {
      if (!db.writes.length) return null
      if (mismatch) return JSON.stringify(empty)
      throw new Error()
    }
    assert.deepEqual(save(db), { status: 'unverified', stage: 'verify', pending: empty })
    assert.equal(db.writes.length, 1)
  }
})

test('two tabs reject stale revision and same-revision byte changes', () => {
  const db = new Memory()
  const a = save(db)
  const b = g.loadGrowthStore(db, today)
  assert.equal(a.status, 'verified')
  assert.equal(b.status, 'ok')
  const next = { ...a.store, revision: 1 }
  const saved = save(db, next, a.snapshot)
  assert.equal(saved.status, 'verified')
  const pending = { ...b.store, revision: 2 }
  assert.deepEqual(save(db, pending, b.snapshot), { status: 'conflict', stage: 'read', pending })
  db.data.set(key, saved.snapshot.raw + ' ')
  assert.equal(save(db, pending, saved.snapshot).status, 'conflict')
  db.data.delete(key)
  assert.equal(save(db, pending, saved.snapshot).status, 'conflict')
  assert.equal(db.writes.length, 2)
})

test('subscribe, ignore unrelated keys, support clear and unsubscribe', () => {
  const source = new EventTarget()
  let count = 0
  const stop = g.subscribeGrowthChanges(source, () => count++)
  const emit = (key: string | null) => source.dispatchEvent(Object.assign(new Event('storage'), { key }))
  emit('other')
  emit(key)
  emit(null)
  stop()
  emit(key)
  assert.equal(count, 2)
})
