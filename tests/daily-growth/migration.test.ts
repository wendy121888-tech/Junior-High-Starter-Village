import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../../src/services/dailyGrowth/index.ts'
import { Memory, now, today, past, log, input } from './fixtures.ts'

test('preview reconciles paired milestones and archives undated history without inventing XP', () => {
  const p = g.previewMigration(input, today)
  assert.equal(p.status, 'ready')
  assert.deepEqual([p.sourceCount,p.importedCount,p.archivedCount], [5,2,3])
  assert.deepEqual(Object.keys(p.store.days), [past])
  assert.deepEqual(p.store.legacy?.checkedIds, ['b'])
  assert.equal(p.store.legacy?.tasks?.[0].completed, true)
  assert.equal(p.store.legacy?.logs?.[0].id, 'undated')
  assert.equal(p.store.legacy?.xp, undefined)
  assert.equal(p.store.days[past].starterEvidence[0].id, 'a')
  assert.equal(p.store.days[past].smallProgress[0].text, log.text)
  assert.equal(p.store.migration?.mappings.length, 2)
  assert.deepEqual(g.previewMigration(input, today), p)
})

test('HH:mm, relative times and timestamp-like IDs remain undated, demo flags isolated', () => {
  const logs = ['今天 07:45','昨天 20:30','09:30'].map((timestamp,i) =>
    ({ ...log, id: i === 2 ? 'log-custom-1234567890' : 'log-' + (i+1), timestamp, occurredOn: undefined, evidenceOrigin: undefined }))
  const p = g.previewMigration({ logs: JSON.stringify(logs) }, today)
  assert.equal(p.status, 'ready')
  assert.deepEqual(p.store.days, {})
  assert.equal(p.store.legacy?.logs?.length, 3)
  assert.deepEqual(p.store.legacy?.demoIds, ['logs:log-1','logs:log-2'])
})

test('legacy XP is separate and historical reflections never award a new credit', () => {
  const p = g.previewMigration(input, today, 300)
  assert.equal(p.status, 'ready')
  assert.equal(p.store.legacy?.xp, 300)
  assert.equal(g.selectScorableActions(p.store, past), undefined)
  assert.equal(g.previewMigration(input, today, NaN).status, 'invalid')
})

test('missing or conflicting evidence, invalid dates and corrupt V1 block writes', () => {
  const db = new Memory()
  for (const bad of [{ tasks: '{' }, { evidence: input.evidence }, { ...input, checked: '[]' },
    ...[{ occurredOn: '2030-01-01' }, { occurredOn: '2026-02-29' }, { evidenceOrigin: undefined }]
      .map(change => ({ logs: JSON.stringify([{ ...log, ...change }]) }))]) {
    assert.equal(g.migrateIfEmpty(db, bad, today, now).status, 'blocked')
  }
  assert.equal(g.migrateIfEmpty(db, {}, today, now).status, 'empty')
  assert.equal(db.writes.length, 0)
})

test('V1 bytes untouched, create-only migration, verified reload, retry never duplicates', () => {
  const db = new Memory()
  for (const name of Object.keys(g.legacyKeys) as (keyof g.LegacyInput)[]) db.data.set(g.legacyKeys[name], input[name]!)
  const before = [...db.data]
  const src = g.readLegacy(db)
  assert.equal(src.status,'read')
  const saved = g.migrateIfEmpty(db, src.input, today, now)
  assert.equal(saved.status,'verified')
  assert.equal(g.migrateIfEmpty(db, input, today, now).status,'conflict')
  assert.deepEqual(db.writes, [g.GROWTH_STORAGE_KEY])
  for (const [key, raw] of before) assert.equal(db.data.get(key), raw)
  assert.deepEqual(JSON.parse(saved.snapshot.raw), saved.store)
  assert.equal(saved.store.days[past].smallProgress.length, 1)
})

test('existing V2, including damaged and unknown versions, is preserved', () => {
  for (const raw of [JSON.stringify(g.createEmptyGrowthStore()),'{','{"schemaVersion":42}']) {
    const db = new Memory()
    db.data.set(g.GROWTH_STORAGE_KEY, raw)
    assert.notEqual(g.migrateIfEmpty(db, input, today, now).status,'verified')
    assert.equal(db.writes.length, 0)
  }
})

test('retry after quota failure, uncertain post-write status remains prepared only', () => {
  const db = new Memory()
  const write = db.setItem.bind(db)
  db.setItem = () => { throw { name: 'QuotaExceededError' } }
  assert.equal(g.migrateIfEmpty(db, input, today, now).status,'quota')
  assert.equal(db.data.size, 0)
  db.setItem = write
  const read = db.getItem.bind(db)
  db.getItem = key => { if (db.writes.length) throw new Error(); return read(key) }
  assert.equal(g.migrateIfEmpty(db, input, today, now).status,'unverified')
  db.getItem = read
  const result = g.loadGrowthStore(db, today)
  assert.equal(result.status,'ok')
  assert.equal(result.store.migration?.status,'prepared')
  assert.equal(g.migrateIfEmpty(db, input, today, now).status,'conflict')
  assert.equal(db.writes.length,1)
})

const action: g.DailyAction = { id: 't', completed: true, titleSnapshot: '測試', dimension: 'social', scoringVersion: 1, source: 'preset' }
const base = g.updateDay(g.createEmptyGrowthStore(), today, today, 'actions', { op: 'put', item: action })
const linked = ['p1','p2'].reduce((store,id) => g.updateDay(store, today, today, 'smallProgress', {
  op: 'put', item: { id, text: '虛構反思', dimension: 'social', scoringVersion: 1,
    evidenceOrigin: 'student_self_report', linkedActionId: action.id },
}), base)

test('multiple linked reflections survive cancellation and deletion with no fallback credit', () => {
  assert.equal(g.selectScorableActions(linked, today)?.length, 1)
  for (const change of [{ op: 'put', item: { ...action, completed: false } }, { op: 'remove', id: action.id }] as const) {
    const next = g.updateDay(linked, today, today, 'actions', change)
    assert.equal(next.days[today].smallProgress.length, 2)
    assert.equal(g.selectScorableActions(next, today), undefined)
  }
})

test('moving either side preserves text and only one scorable action', () => {
  for (const [kind,id] of [['actions','t'],['smallProgress','p1']] as const) {
    const moved = g.updateDay(linked, today, today, kind, { op: 'move', id, to: past })
    const days = [today,past]
    assert.equal(days.flatMap(date => g.selectScorableActions(moved, date) ?? []).length,1)
    assert.equal(days.flatMap(date => moved.days[date].smallProgress).length,2)
  }
})

test('same credit with conflicting policy or dimension rejects scoring', () => {
  for (const change of [{ scoringVersion: 2 }, { dimension: 'time' }] as const) {
    const next = g.updateDay(base, today, today, 'actions', {
      op: 'put', item: { ...action, ...change, id: 'other', creditId: 't' },
    })
    assert.throws(() => g.selectScorableActions(next, today), RangeError)
  }
})

test('reject forged archive counts and loss of legacy credit isolation', () => {
  const result = g.previewMigration(input, today)
  assert.equal(result.status, 'ready')
  const damaged = structuredClone(result.store)
  damaged.legacy!.logs = []
  assert.throws(() => g.assertGrowthStore(damaged, today))
  delete result.store.days[past].smallProgress[0].legacyId
  assert.throws(() => g.assertGrowthStore(result.store, today))
})

test('clean retry after a failed write and no prior persisted V2', () => {
  const db = new Memory()
  const set = db.setItem.bind(db)
  db.setItem = () => { throw new Error() }
  assert.equal(g.migrateIfEmpty(db, input, today, now).status, 'unavailable')
  db.setItem = set
  assert.equal(g.migrateIfEmpty(db, input, today, now).status, 'verified')
  assert.equal(db.writes.length, 1)
})
