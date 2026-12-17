import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Memory } from './fixtures.ts'
import { createController, createEmptyGrowthStore, recordProgress, updateDay, shiftMonth, recordMilestone } from '../../src/services/dailyGrowth/index.ts'

function fixture() {
  let time = new Date(2026,11,31,23,59,59)
  const db = new Memory()
  const controller = createController(db, () => time)
  controller.initialize()
  return { controller, db, midnight() { time = new Date(2027,0,1); controller.tick() } }
}

test('browsing and selecting future days or returning today creates no records', () => {
  const {controller:c,db} = fixture()
  const month = shiftMonth(c.get().selectedDate.slice(0,7),1)
  assert.equal(c.get().selectedDate,'2026-12-31')
  c.select(month + '-03')
  assert.equal(c.get().selectedDate,'2027-01-03')
  assert.equal(c.get().confirmed,undefined)
  assert.throws(()=>c.select('2027-02-29'))
  c.select(c.get().todayDate)
  assert.equal(c.get().selectedDate,'2026-12-31')
  assert.deepEqual(db.writes,[])
})

test('future selection does not permit future achievements or redirect global milestones', () => {
  const {controller:c} = fixture()
  c.select('2027-01-05')
  const {selectedDate, todayDate} = c.get()
  assert.throws(()=>recordProgress(createEmptyGrowthStore(), todayDate, selectedDate,'a','練習','time'))
  for (const completed of [true,false]) assert.throws(()=>updateDay(createEmptyGrowthStore(),todayDate,selectedDate,'actions',
    {op:'put',item:{id:'a',source:'preset',completed,titleSnapshot:'示例',dimension:'social',scoringVersion:1}}))
  c.edit((store,today)=>recordMilestone(store,today,'x',true))
  assert.deepEqual(Object.keys(c.get().confirmed!.days),[todayDate])
})

test('year boundary follows today, draft keeps original date', () => {
  const {controller:c,midnight} = fixture()
  const draftDate = c.get().selectedDate
  midnight()
  assert.equal(c.get().selectedDate,'2027-01-01')
  c.edit((store,today)=>recordProgress(store,today,draftDate,'a','測試','time'))
  assert.deepEqual(Object.keys(c.get().confirmed!.days),['2026-12-31'])
})

test('historical and future selections remain stable across midnight', () => {
  for (const selected of ['2026-11-28','2027-02-01']) {
    const {controller:c,midnight,db} = fixture()
    c.select(selected)
    midnight()
    assert.equal(c.get().selectedDate,selected)
    assert.equal(c.get().todayDate,'2027-01-01')
    assert.equal(db.writes.length,0)
  }
})
