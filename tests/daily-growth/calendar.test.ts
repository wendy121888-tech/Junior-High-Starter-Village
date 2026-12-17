import { test } from 'node:test'
import assert from 'node:assert/strict'
import { arrowTarget, dateKey, dateLabel, daysInMonth, isLeapYear, monthCells, relativeDate, shiftMonth, weekday } from '../../src/services/dailyGrowth/calendar.ts'

test('Gregorian February and other month lengths', () => {
  assert.equal(isLeapYear(2028), true)
  assert.equal(isLeapYear(2100), false)
  assert.equal(isLeapYear(2000), true)
  assert.deepEqual([daysInMonth(2100,2),daysInMonth(2028,2),daysInMonth(2026,4),daysInMonth(2026,12)], [28,29,30,31])
})

test('Monday at column zero and blank padding to complete weeks', () => {
  assert.equal(weekday('2026-06-01'),0)
  assert.equal(monthCells('2026-06')[0],'2026-06-01')
  const cells = monthCells('2026-03')
  assert.equal(cells.length,42)
  assert.deepEqual(cells.slice(0,6),Array(6).fill(null))
  assert.equal(cells[6],'2026-03-01')
  assert.equal(cells.at(-1),null)
})

test('all months across a leap cycle are contiguous and have no duplicate DST dates', () => {
  for (let year = 2025; year <= 2028; year++) for (let month=1; month<=12; month++) {
    const key = dateKey(year,month,1).slice(0,7)
    const cells = monthCells(key)
    assert.equal(cells.length%7,0)
    assert.deepEqual(cells.filter(Boolean),Array.from({length:daysInMonth(year,month)},(_,i)=>dateKey(year,month,i+1)))
  }
  assert.equal(arrowTarget('2026-03-08','ArrowRight'),'2026-03-09')
  assert.equal(arrowTarget('2026-11-01','ArrowLeft'),'2026-10-31')
})

test('calendar keys and range limits validate at runtime', () => {
  assert.equal(dateKey(2028,2,29),'2028-02-29')
  assert.throws(()=>dateKey(2100,2,29))
  assert.throws(()=>monthCells('2026-13'))
  assert.throws(()=>dateKey(2026,1,1.5))
  assert.equal(arrowTarget('0001-01-01','ArrowLeft'),'0001-01-01')
  assert.equal(arrowTarget('9999-12-31','ArrowDown'),'9999-12-31')
})

test('month navigation across year and arrows across weeks', () => {
  assert.equal(shiftMonth('2026-12',1),'2027-01')
  assert.equal(shiftMonth('2027-01',-1),'2026-12')
  assert.equal(arrowTarget('2026-12-28','ArrowDown'),'2027-01-04')
  assert.equal(arrowTarget('2027-01-04','ArrowUp'),'2026-12-28')
})

test('full localized date name and temporal semantics are independent of focus', () => {
  assert.equal(dateLabel('2026-12-16'),'2026 年 12 月 16 日 星期三')
  assert.deepEqual([15,16,17].map(day=>relativeDate(dateKey(2026,12,day),'2026-12-16')),['past','today','future'])
})
