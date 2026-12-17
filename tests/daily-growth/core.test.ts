import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../../src/services/dailyGrowth/index.ts'

// Synthetic fixtures only.
const today = '2026-01-01', past = '2025-12-31', future = '2026-01-02'
const empty = g.createEmptyGrowthStore()
const items: g.DailyItems = {
  actions: { id: 'r', source: 'preset', titleSnapshot: '練習', dimension: 'resilience', completed: true, scoringVersion: 7 },
  grades: { id: 'g', subject: '測試科', assessmentType: '測驗', score: 0, maxScore: 20 },
  emotions: { id: 'e', emotionIds: ['calm', 'happy'] },
  smallProgress: { id: 'p', text: '測試進步', dimension: 'time', scoringVersion: 7, evidenceOrigin: 'student_self_report' },
  events: { id: 'v', title: '虛構活動', type: 'activity' },
  starterEvidence: { id: 's', source: 'starter_checklist' },
}
function put<K extends g.Collection>(store: g.GrowthStoreV2, key: K, date = today, item = items[key]) {
  return g.updateDay(store, today, date, key, { op: 'put', item })
}
const full = g.collections.reduce((store, key) => put(store, key), empty)

test('local midnight, calendar boundaries and ISO weeks', () => {
  assert.equal(g.getLocalDateKey(new Date(2026, 0, 1, 0, 1)), today)
  assert.equal(g.getLocalDateKey(new Date(2025, 11, 31, 23, 59)), past)
  assert.equal(g.addCalendarDays(past, 1), today)
  assert.equal(g.addCalendarDays('2024-03-01', -1), '2024-02-29')
  assert.deepEqual(g.getWeekRange(today), { start: '2025-12-29', end: '2026-01-04' })
  for (const key of ['2026-02-29','2026-04-31','2026-1-01','0000-01-01','']) {
    assert.throws(() => g.getDailyRecord(empty, key))
  }
  assert.throws(() => g.getLocalDateKey(new Date(NaN)))
})

test('absent dates, version and JSON roundtrip', () => {
  assert.equal(g.getDailyRecord(empty, today), undefined)
  assert.equal(g.selectScorableActions(empty, today), undefined)
  assert.deepEqual(empty.days, {})
  assert.deepEqual(Object.keys(full.days), [today])
  g.assertGrowthStore(JSON.parse(JSON.stringify(full)), today)
  assert.throws(() => g.assertGrowthStore({ ...full, schemaVersion: 3 }, today))
  assert.throws(() => g.assertGrowthStore({ ...full, days: { [past]: full.days[today] } }, today))
  assert.throws(() => g.selectDateRange(full, today, past))
  assert.equal(g.GROWTH_STORAGE_KEY, 'jh_village_growth_v2')
})

for (const kind of g.collections) {
  test(kind + ' create, replace, move, remove without mutating siblings', () => {
    const before = structuredClone(full)
    const again = put(full, kind)
    assert.equal(again.days[today][kind].length, 1)
    const id = items[kind].id
    const moved = g.updateDay(again, today, today, kind, { op: 'move', id, to: past })
    assert.deepEqual(g.selectDateRange(moved, past, today).map(d => d.date), [past, today])
    assert.deepEqual(moved.days[past][kind], [items[kind]])
    assert.deepEqual(moved.days[today], { ...before.days[today], [kind]: [] })
    const removed = g.updateDay(moved, today, past, kind, { op: 'remove', id })
    assert.equal(removed.days[past], undefined)
    assert.deepEqual(full, before)
  })
  test(kind + ' future permissions at insert and move', () => {
    const move = () => g.updateDay(full, today, today, kind, { op: 'move', id: items[kind].id, to: future })
    if (kind === 'events') {
      assert.equal(move().days[future].events.length, 1)
      assert.equal(g.selectScorableActions(put(empty, kind, future), future), undefined)
    } else {
      assert.throws(() => put(empty, kind, future))
      assert.throws(move)
    }
  })
}

test('milestones are unique across dates and moves never overwrite', () => {
  assert.throws(() => put(full, 'starterEvidence', past))
  const two = put(full, 'grades', past)
  assert.throws(() => g.updateDay(two, today, today, 'grades', { op: 'move', id: 'g', to: past }))
  assert.equal(two.days[past].grades.length, 1)
})

test('grade bounds, multiple assessments and emotions, cloned inputs', () => {
  for (const [score, maxScore] of [[NaN,20],[Infinity,20],[1,Infinity],[0,0],[-1,10],[11,10],[1,1e99]]) {
    assert.throws(() => put(empty, 'grades', today, { ...items.grades, score, maxScore }))
  }
  const changed = put(full, 'grades', today, { ...items.grades, score: 15 })
  assert.equal(changed.days[today].grades[0].score, 15)
  assert.equal(full.days[today].grades[0].score, 0)
  assert.equal(put(changed, 'grades', today, { ...items.grades, id: 'g2' }).days[today].grades.length, 2)
  const emotion = { ...items.emotions, id: 'e2' }
  const next = put(full, 'emotions', today, emotion)
  emotion.emotionIds = []
  assert.equal(next.days[today].emotions.length, 2)
  assert.equal(next.days[today].emotions[1].emotionIds.length, 2)
  assert.throws(() => put(full, 'emotions', today, emotion))
  assert.throws(() => put(full, 'emotions', today, { id: 'xx', emotionIds: ['happy','happy'] }))
})

test('custom catalog changes preserve historical action title and dimension', () => {
  const task = { id: 'r', title: '練習', dimension: 'resilience', archived: false } as const
  const first = put(g.upsertCustomAction(empty, today, task), 'actions', today, { ...items.actions, source: 'custom' })
  const changed = g.upsertCustomAction(first, today, { ...task, title: '修改', dimension: 'time', archived: true })
  assert.equal(first.customActions[0].archived, false)
  assert.equal(changed.days[today].actions[0].titleSnapshot, task.title)
  assert.equal(changed.days[today].actions[0].dimension, task.dimension)
})

test('one credit per date and stable ID, cancellation, practice and linked reflection', () => {
  const first = put(empty, 'actions')
  const off = put(first, 'actions', today, { ...items.actions, completed: false })
  assert.equal(g.selectScorableActions(off, today), undefined)
  const both = put(put(off, 'actions'), 'actions', today, { ...items.actions, id: 'breath', source: 'breathing', creditId: 'r' })
  const linked = put(both, 'smallProgress', today, { ...items.smallProgress, linkedActionId: 'r' })
  assert.deepEqual(g.selectScorableActions(linked, today), g.selectScorableActions(first, today))
  assert.equal(g.selectScorableActions(linked, today)?.length, 1)
  assert.notDeepEqual(g.selectScorableActions(put(linked, 'actions', past), past), g.selectScorableActions(first, today))
})

test('credit projection excludes grades, moods, milestones, events, legacy XP and free text', () => {
  const credits = g.selectScorableActions({ ...full, legacy: { xp: 999 } }, today)
  assert.deepEqual(credits, g.selectScorableActions(put(put(empty, 'actions'), 'smallProgress'), today))
  assert.deepEqual(credits?.map(c => Object.keys(c).sort()), Array(2).fill(['dimension','key','scoringVersion']))
  const privateOnly = put(put(put(empty, 'grades'), 'emotions'), 'events')
  assert.equal(g.selectScorableActions(privateOnly, today), undefined)
})
