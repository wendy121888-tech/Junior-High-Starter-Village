import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../../src/services/dailyGrowth/index.ts'
import { today, past } from './fixtures.ts'

const event: g.CalendarEvent = {id:'e',type:'exam',title:'測試'}
const empty = g.createEmptyGrowthStore()
const future = '2027-01-01'
const first = g.changeEvent(empty,today,{date:future},future,event)

test('future day accepts all-day and multiple scheduled events in chronological order', () => {
  let s = first
  for (const startTime of ['13:00','08:00']) {
    s = g.changeEvent(s,today,{date:future},future,{...event,id:startTime,startTime,endTime:'15:00'})
  }
  assert.deepEqual(g.daySummary(s,future,today).events.map(e=>e.startTime),[undefined,'08:00','13:00'])
  assert.deepEqual(empty.days,{})
  assert.equal(g.daySummary(s,future,future).tasks,0)
  assert.equal(g.selectScorableActions(s,future),undefined)
  assert.throws(()=>g.recordProgress(s,today,future,'p','測試','time'))
})

test('future edit and delete preserve stable ID and never create action evidence', () => {
  const edit = {...event,title:'更正',startTime:'07:10'}
  const updated = g.changeEvent(first,today,{date:future,original:event},future,edit)
  assert.deepEqual(updated.days[future].events,[edit])
  assert.equal(g.selectScorableActions(updated,future),undefined)
  const removed = g.changeEvent(updated,today,{date:future,original:edit},future,null)
  assert.equal(removed.days[future],undefined)
  assert.equal(first.days[future].events[0].title,event.title)
})

test('invalid titles, dates, ordering and orphan end times are rejected', () => {
  for (const patch of [{title:'   '},{startTime:'24:01'},{endTime:'12:00'},
    {startTime:'10:00',endTime:'10:00'},{startTime:'19:30',endTime:'08:00'}]) {
    assert.throws(()=>g.changeEvent(empty,today,{date:today},today,{...event,...patch}))
  }
  assert.throws(()=>g.changeEvent(empty,today,{date:today},'2027-02-29',event))
})

test('reschedule and edit preserve both dates and all other collections', () => {
  let store = g.createEmptyGrowthStore()
  for (const date of [past,today]) {
    store = g.recordProgress(store,today,date,'p','私人紀錄','time')
    const day = store.days[date]
    day.grades.push({id:'g',subject:'測試',assessmentType:'測試',score:1,maxScore:10})
    day.emotions.push({id:'m',emotionIds:['sad']})
    day.actions.push({id:'t',source:'preset',completed:true,dimension:'time',scoringVersion:1,titleSnapshot:'測試'})
  }
  const saved = g.changeEvent(store,today,{date:past},past,event)
  const updated = {...event,title:'改期'}
  const moved = g.changeEvent(saved,today,{date:past,original:event},today,updated)
  assert.deepEqual(moved.days[past],store.days[past])
  assert.deepEqual(moved.days[today],{...store.days[today],events:[updated]})
  assert.deepEqual(saved.days[past].events,[event])
  for (const date of [past,today]) assert.deepEqual(g.selectScorableActions(moved,date),g.selectScorableActions(store,date))
})

test('destination collisions and stale edits cannot replace other events', () => {
  const both = g.changeEvent(first,today,{date:today},today,event)
  assert.throws(()=>g.changeEvent(both,today,{date:today,original:event},future,event))
  assert.throws(()=>g.changeEvent(both,today,{date:today,original:{...event,title:'舊'}},today,event))
  assert.throws(()=>g.changeEvent(first,today,{date:future,original:event},today,{...event,id:'other'}))
})
