import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../../src/services/dailyGrowth/index.ts'
import { today } from './fixtures.ts'

test('empty dates and undated archive produce no markers', () => {
  const store = { ...g.createEmptyGrowthStore(), legacy: { xp: 30, checkedIds: ['legacy'] } }
  assert.deepEqual(g.markers(g.daySummary(store, today, today)), [])
  assert.deepEqual(g.daySummary(store, today, today).moods, [])
  assert.deepEqual(store.days, {})
})

test('mixed month projection is read-only, de-duplicates IDs and separates milestones', () => {
  const day = g.createDailyGrowthRecord(today)
  const store = { ...g.createEmptyGrowthStore(), days: { [today]: day } }
  const action: g.DailyAction = { id:'t', titleSnapshot:'測試', dimension:'time', scoringVersion:1, source:'preset', completed:true }
  day.actions.push(action, action, { ...action, id:'alias', creditId:'t' })
  day.emotions.push({ id:'e', emotionIds:['happy','tired'] }, { id:'f', emotionIds:['happy'] })
  day.grades.push({ id:'g', subject:'測試', assessmentType:'練習', score:0, maxScore:10 })
  day.grades.push(day.grades[0])
  day.starterEvidence.push({ id:'m', source:'starter_checklist' })
  day.starterEvidence.push(day.starterEvidence[0])
  day.smallProgress.push({ id:'p', text:'私人反思', evidenceOrigin:'student_self_report', dimension:'time', scoringVersion:1 })
  day.events.push({ id:'v', title:'私人安排', type:'other' })
  const before = structuredClone(store)
  assert.deepEqual(g.daySummary(store, today, today), {
    tasks:1, grades:1, moods:['happy','tired'], milestones:1, progress:true, events:day.events,
  })
  const cells = g.monthSummary(store,'2026-12',today)
  assert.equal(cells.find(c=>c?.date === today)?.tags.length,6)
  assert.doesNotMatch(JSON.stringify(cells), /私人/)
  assert.equal(g.monthSummary(store,'2027-01',today).some(c=>c?.tags.length),false)
  assert.deepEqual(store,before)
})

test('cancellation and withdrawal immediately remove only their own markers', () => {
  let store = g.recordMilestone(g.createEmptyGrowthStore(),today,'m',true)
  const item: g.DailyAction = { id:'t', titleSnapshot:'測試', dimension:'time', scoringVersion:1, source:'preset', completed:true }
  store = g.updateDay(store,today,today,'actions',{op:'put',item})
  assert.equal(g.daySummary(store,today,today).tasks,1)
  store = g.updateDay(store,today,today,'actions',{op:'put',item:{...item,completed:false}})
  assert.equal(g.daySummary(store,today,today).tasks,0)
  assert.equal(g.daySummary(store,today,today).milestones,1)
  store = g.recordMilestone(store,today,'m',false)
  assert.deepEqual(g.markers(g.daySummary(store,today,today)),[])
})

test('grade or mood alone cannot earn credit, future projection hides actuals', () => {
  const day = g.createDailyGrowthRecord(today)
  day.grades.push({ id:'g', subject:'測試', assessmentType:'小考', score:100, maxScore:100 })
  day.emotions.push({id:'e',emotionIds:['worried']})
  const store = { ...g.createEmptyGrowthStore(), days:{[today]:day} }
  assert.equal(g.selectScorableActions(store,today),undefined)
  assert.deepEqual(g.markers(g.daySummary(store,today,'2026-12-15')),[])
})
