import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createController, changeEvent, daySummary } from '../../src/services/dailyGrowth/index.ts'
import { Memory, today } from './fixtures.ts'

const target = '2027-01-03'
const original = { id:'event', type:'exam' as const, title:'測試' }
const revised = { ...original, title:'更正測試' }

function setup() {
  let now = new Date(2026,11,16,20)
  const db = new Memory()
  const c = createController(db,()=>now)
  c.initialize()
  c.edit((s,t)=>changeEvent(s,t,{date:today},today,original))
  const source = {date:today,original}
  const move = () => c.edit((s,t)=>changeEvent(s,t,source,target,revised))
  function fail() {
    const write = db.setItem.bind(db)
    db.setItem = () => { throw {name:'QuotaExceededError'} }
    move()
    db.setItem = write
  }
  return { c, db, move, fail, time: (n:Date) => { now=n; c.tick() } }
}

test('failed move leaves selection and confirmed summary unchanged, preserving input',()=>{
  const {c,fail} = setup()
  fail()
  const s = c.get()
  assert.equal(s.status,'pending-save')
  assert.equal(s.selectedDate,today)
  assert.deepEqual(daySummary(s.confirmed!,target,today).events,[])
  assert.deepEqual(s.pending?.days[target].events,[revised])
})
test('retry verifies the same ID before explicit navigation without a write',()=>{
  const {db,c,fail} = setup()
  fail()
  c.retry()
  assert.equal(c.get().status,'ready')
  assert.deepEqual(c.get().confirmed?.days[target].events,[revised])
  assert.equal(c.get().selectedDate,today)
  c.select(target)
  assert.equal(c.get().selectedDate,target)
  assert.equal(db.writes.length,2)
})
test('conflict prevents retry overwriting another tab even after quota recovery',()=>{
  const {db,c,fail} = setup()
  fail()
  const other = createController(db,()=>new Date(2026,11,16,21))
  other.initialize()
  other.edit((s,t)=>changeEvent(s,t,{date:today,original},today,{...original,title:'另一分頁'}))
  c.external()
  c.retry()
  assert.equal(c.get().status,'conflict')
  c.discard(true)
  assert.equal(c.get().confirmed?.days[today].events[0].title,'另一分頁')
  assert.equal(db.writes.length,2)
})
test('rollback before creation fails validation before the snapshot check',()=>{
  const {db,c,move,time} = setup()
  time(new Date(2026,11,16,19))
  move()
  assert.equal(c.get().reason,'invalid')
  assert.deepEqual(c.get().pending?.days[target].events,[revised])
  assert.equal(db.writes.length,1)
})
test('changing day, month and midnight does not retarget an open edit',()=>{
  const {c,time,move} = setup()
  c.select('2026-12-15')
  c.select('2027-02-01')
  time(new Date(2026,11,17))
  move()
  assert.equal(c.get().selectedDate,'2027-02-01')
  assert.deepEqual(c.get().confirmed?.days[target].events,[revised])
  assert.equal(c.get().confirmed?.days[today],undefined)
})

test('rollback between creation and latest update stops a move at snapshot comparison',()=>{
  const {db,c,move,time} = setup()
  time(new Date(2026,11,16,22))
  c.edit((s,t)=>changeEvent(s,t,{date:today},today,{...original,id:'second'}))
  time(new Date(2026,11,16,21))
  move()
  assert.equal(c.get().reason,'conflict')
  assert.equal(db.writes.length,2)
  assert.deepEqual(c.get().confirmed?.days[today].events.map(e=>e.id),['event','second'])
})
