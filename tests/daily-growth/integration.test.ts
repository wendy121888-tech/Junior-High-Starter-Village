import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../../src/services/dailyGrowth/index.ts'
import { Memory, today } from './fixtures.ts'

// Keep the local calendar fixture on Dec 16 even west of UTC.
const now = new Date(2026, 11, 16, 12)

test('two tabs sync verified changes and protect pending until explicit discard', () => {
  const db = new Memory()
  const a = g.createController(db, () => now)
  const b = g.createController(db, () => now)
  a.initialize()
  b.initialize()
  a.edit((s,t) => g.recordMilestone(s,t,'a',true))
  b.external()
  assert.deepEqual(b.get().confirmed,a.get().confirmed)
  a.edit((s,t) => g.recordMilestone(s,t,'b',true))
  b.edit((s,t) => g.recordMilestone(s,t,'c',true))
  const draft = b.get().pending
  assert.ok(draft)
  b.external()
  b.retry()
  b.discard(false)
  assert.equal(b.get().pending,draft)
  assert.equal(b.get().status,'conflict')
  b.discard(true)
  assert.deepEqual(b.get().confirmed,a.get().confirmed)
  assert.equal(db.writes.length,2)
})

test('same revision with changed raw bytes blocks saving', () => {
  const db = new Memory()
  const c = g.createController(db, () => now)
  c.initialize()
  c.edit((s,t) => g.recordMilestone(s,t,'x',true))
  db.data.set(g.GROWTH_STORAGE_KEY,c.get().snapshot!.raw + ' ')
  c.edit((s,t) => g.recordMilestone(s,t,'y',true))
  assert.equal(c.get().status,'conflict')
  assert.equal(db.writes.length,1)
})

test('inconsistent credit metadata stops dashboard use without writing', () => {
  const db = new Memory()
  const day = g.createDailyGrowthRecord(today)
  for (const id of ['a','b']) day.actions.push({ id, titleSnapshot:id, completed:true,
    creditId:'shared', source:'preset', dimension:id === 'a' ? 'time' : 'social', scoringVersion:1 })
  db.data.set(g.GROWTH_STORAGE_KEY,JSON.stringify({ ...g.createEmptyGrowthStore(), days:{ [today]:day } }))
  const c = g.createController(db, () => now)
  c.initialize()
  assert.equal(c.get().reason,'credits')
  assert.equal(c.get().status,'recovery-required')
  assert.equal(db.writes.length,0)
})
