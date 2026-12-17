import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../../src/services/dailyGrowth/index.ts'
import { Memory, now, input } from './fixtures.ts'

test('quota pending can retry after permission restored', () => {
  const db = new Memory()
  const c = g.createController(db, () => now)
  c.initialize()
  const set = db.setItem.bind(db)
  db.setItem = () => { throw { name: 'QuotaExceededError' } }
  c.edit((s,t) => g.recordMilestone(s,t,'x',true))
  assert.equal(c.get().reason,'quota')
  assert.ok(c.get().pending)
  db.setItem = set
  c.retry()
  assert.ok(c.get().confirmed)
  assert.equal(c.get().pending,undefined)
})

test('uncertain migration only rereads exact expected bytes, never writes twice', () => {
  const db = new Memory()
  db.data.set(g.legacyKeys.logs,input.logs!)
  const c = g.createController(db, () => now)
  c.initialize()
  const read = db.getItem.bind(db)
  db.getItem = key => { if (db.writes.length) throw new Error(); return read(key) }
  c.confirm()
  assert.equal(c.get().reason,'unverified')
  const raw = db.data.get(g.GROWTH_STORAGE_KEY)!
  db.getItem = read
  db.data.set(g.GROWTH_STORAGE_KEY, raw + ' ')
  c.retry()
  assert.equal(c.get().status,'recovery-required')
  db.data.set(g.GROWTH_STORAGE_KEY, raw)
  c.retry()
  assert.equal(c.get().status,'ready')
  assert.equal(db.writes.length,1)
})

test('security error and cleared storage do not recreate or migrate', () => {
  const db = new Memory()
  const c = g.createController(db, () => now)
  c.initialize()
  c.edit((s,t) => g.recordMilestone(s,t,'x',true))
  db.data.delete(g.GROWTH_STORAGE_KEY)
  c.external()
  assert.equal(c.get().reason,'cleared')
  db.getItem = () => { throw { name:'SecurityError' } }
  c.retry()
  assert.equal(c.get().status,'storage-unavailable')
  assert.equal(db.writes.length,1)
})
