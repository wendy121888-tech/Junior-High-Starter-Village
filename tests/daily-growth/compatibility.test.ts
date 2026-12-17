import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../../src/services/dailyGrowth/index.ts'
import { Memory, today, past, input } from './fixtures.ts'

// Keep the local calendar fixture on Dec 16 even west of UTC.
const now = new Date(2026, 11, 16, 12)

const task = { id: g.breathingId, title: '測試呼吸', dimension: 'resilience', completed: true,
  points: 3, xp: 4, category: '測試', description: '' } as const

test('definition defaults do not become achievements; breathing and checklist task share one ID', () => {
  const empty = g.createEmptyGrowthStore()
  assert.equal(g.projectGrowth(empty, today, [task], now).tasks[0].completed, false)
  const first = g.recordTask(empty, today, today, task, true, true)
  const twice = g.recordTask(first, today, today, task, true)
  assert.equal(g.selectScorableActions(twice, today)?.length, 1)
  assert.equal(g.projectGrowth(twice, past, [task], now).logs.length, 0)
  const off = g.recordTask(twice, today, today, task, false)
  assert.equal(g.selectScorableActions(off, today), undefined)
  assert.deepEqual(empty.days, {})
})

test('revocation keeps undated archive counts, survives reload and rechecking gets real date', () => {
  const p = g.previewMigration(input, today)
  assert.equal(p.status, 'ready')
  assert.ok(g.projectGrowth(p.store, today, [], now).checkedIds.includes('b'))
  const off = g.recordMilestone(p.store, today, 'b', false)
  const db = new Memory()
  assert.equal(g.saveGrowthStore(db, off, null, today, now).status, 'verified')
  const loaded = g.loadGrowthStore(db, today)
  assert.equal(loaded.status, 'ok')
  assert.deepEqual(loaded.store.migration, p.store.migration)
  assert.deepEqual(loaded.store.legacy, p.store.legacy)
  assert.deepEqual(g.projectGrowth(loaded.store, today, [], now).checkedIds, ['a'])
  const checked = g.recordMilestone(loaded.store, today, 'b', true)
  assert.equal(checked.days[today].starterEvidence[0].id, 'b')
  assert.equal(g.recordMilestone(checked, today, 'b', false).days[today], undefined)
  for (const ids of [['missing'], ['b','b']]) assert.throws(() => g.assertGrowthStore({ ...off, revokedLegacyIds: ids }, today))
})

test('weekly evidence is dated, excludes archive and strips text', () => {
  const p = g.previewMigration(input, today)
  assert.equal(p.status, 'ready')
  const store = g.recordProgress(p.store, today, today, 's', '虛構私人內容', 'social')
  const before = structuredClone(store)
  const view = g.projectGrowth(store, today, [], now)
  assert.deepEqual(view.weekly?.logs, [{ source: 'custom', dimension: 'social', occurredOn: today }])
  assert.equal(view.logs.length, 1)
  assert.equal(view.archive.length, 2)
  assert.equal(JSON.stringify(view.weekly).includes('虛構私人內容'), false)
  assert.deepEqual(store, before)
})
