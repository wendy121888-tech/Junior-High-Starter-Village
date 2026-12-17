import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../../src/services/dailyGrowth/index.ts'
import { Memory, now, input } from './fixtures.ts'

test('repeated initialization and re-subscription do not write a blank store', () => {
  const db = new Memory()
  const c = g.createController(db, () => now)
  let calls = 0
  const listener = () => calls++
  const stop = c.subscribe(listener)
  c.initialize()
  stop()
  c.initialize()
  const cleanup = c.subscribe(listener)
  c.initialize()
  cleanup()
  assert.equal(calls, 2)
  assert.equal(c.get().status, 'ready')
  assert.equal(c.get().confirmed, undefined)
  assert.equal(db.writes.length, 0)
})

test('preview revalidates all four V1 strings and requires a second confirmation', () => {
  const db = new Memory()
  db.data.set(g.legacyKeys.logs, input.logs!)
  const c = g.createController(db, () => now)
  c.initialize()
  c.initialize()
  assert.equal(c.get().status, 'migration-preview')
  assert.equal(db.writes.length, 0)
  db.data.set(g.legacyKeys.checked, '["test"]')
  const original = [...db.data]
  c.confirm()
  assert.equal(c.get().reason, 'changed')
  assert.equal(db.writes.length, 0)
  c.confirm()
  c.confirm()
  assert.equal(c.get().status, 'ready')
  assert.deepEqual(db.writes, [g.GROWTH_STORAGE_KEY])
  for (const [key,raw] of original) assert.equal(db.data.get(key), raw)
  db.reads = []
  g.createController(db, () => now).initialize()
  assert.deepEqual(db.reads, [g.GROWTH_STORAGE_KEY])
})

test('corrupt and unsupported V2 block V1 fallback and writes', () => {
  for (const raw of ['{', '{"schemaVersion":3}']) {
    const db = new Memory()
    db.data.set(g.GROWTH_STORAGE_KEY, raw)
    const c = g.createController(db, () => now)
    c.initialize()
    c.confirm()
    assert.equal(c.get().status, 'recovery-required')
    assert.deepEqual(db.reads, [g.GROWTH_STORAGE_KEY])
    assert.deepEqual(db.writes, [])
  }
})

test('midnight follows today but preserves the selected historical date', () => {
  let day = 15
  const c = g.createController(new Memory(), () => new Date(2026,11,day))
  c.initialize()
  day++
  c.tick()
  assert.equal(c.get().selectedDate, '2026-12-16')
  c.select('2026-12-14')
  day++
  c.tick()
  assert.equal(c.get().todayDate, '2026-12-17')
  assert.equal(c.get().selectedDate, '2026-12-14')
})
