import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight, Sprout } from 'lucide-react'
import { arrowTarget, shiftMonth, weekdays } from '../services/dailyGrowth/calendar'
import { CalendarDayCell } from './CalendarDayCell'

import { monthSummary } from '../services/dailyGrowth/calendarSummary'
import type { GrowthStoreV2 } from '../types/dailyGrowth'

interface Props { store: GrowthStoreV2; today: string; selected: string; onSelect: (date: string) => void }

export function GrowthCalendar({ store, today, selected, onSelect }: Props) {
  // Follow the selection until the user browses a different month.
  const [browse, setBrowse] = useState<string | null>(null)
  const visibleMonth = browse ?? selected.slice(0, 7)
  // Keep historical checklist evidence in the store, outside the journal's daily tags.
  const cells = useMemo(() => monthSummary(store, visibleMonth, today).map(cell =>
    cell && { ...cell, tags: cell.tags.filter(tag => tag.icon !== '⚑') }
  ), [store, visibleMonth, today])
  const [cursor, setCursor] = useState('')
  const grid = useRef<HTMLDivElement>(null)
  const focus = useRef(false)
  const active = [cursor, selected, today].find(d => d.startsWith(visibleMonth)) ?? visibleMonth + '-01'
  const [year, month] = visibleMonth.split('-').map(Number)
  useLayoutEffect(() => {
    if (!focus.current) return
    focus.current = false
    grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus()
  }, [active, visibleMonth])

  function navigate(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      select(date)
      return
    }
    const target = arrowTarget(date, event.key)
    if (!target) return
    event.preventDefault()
    if (target === date) return
    focus.current = true
    setCursor(target)
    setBrowse(target.slice(0, 7))
  }
  function select(date: string) {
    setCursor('')
    setBrowse(null)
    onSelect(date)
  }
  function move(step: -1 | 1) {
    setCursor('')
    setBrowse(shiftMonth(visibleMonth, step))
  }
  const button = 'grid size-10 place-items-center rounded-full bg-stone-100 hover:bg-emerald-100 focus-visible:outline-2 disabled:opacity-40'
  return <section aria-labelledby="journey" className="min-w-0 rounded-3xl border border-[var(--border-soft)] bg-white p-3 shadow-xs sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="journey" className="flex items-center gap-2 font-extrabold sm:text-xl">
        <Sprout className="text-[var(--color-primary)]" aria-hidden="true"/>
        <span>我的成長旅程<span className="block text-xs font-semibold text-stone-600 sm:inline" lang="en">｜Daily Growth Journey</span></span>
      </h2>
      <button type="button" onClick={() => select(today)} className="rounded-full bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-900 hover:bg-emerald-100">今天</button>
    </div>
    <div className="my-3 flex items-center justify-center gap-4">
      <button type="button" aria-label="前一月" disabled={visibleMonth === '0001-01'} className={button} onClick={() => move(-1)}><ChevronLeft/></button>
      <h3 aria-live="polite" className="min-w-32 text-center text-lg font-bold tabular-nums">{year} 年 {month} 月</h3>
      <button type="button" aria-label="下一月" disabled={visibleMonth === '9999-12'} className={button} onClick={() => move(1)}><ChevronRight/></button>
    </div>
    <div ref={grid} className="grid grid-cols-7 gap-1 sm:gap-2">
      {weekdays.map((w, i) => <span key={w} className={`pb-2 text-center text-sm font-bold ${i > 4 ? 'text-orange-800' : 'text-stone-600'}`}>{w}</span>)}
      {cells.map((cell, i) => cell ?
        <CalendarDayCell key={cell.date} date={cell.date} tags={cell.tags} weekend={i % 7 > 4} selected={cell.date === selected} today={today}
          active={cell.date === active} select={select} navigate={navigate}/> : <span aria-hidden="true" key={i}/>)}
    </div>
    <p className="mt-4 text-center text-xs text-stone-600">外框代表今天 · 底線代表選取 · ○ 未來日期<br/>📌 行程 · ✓ 任務 · 😊 心情 · 📚 成績 · ★ 小進步<br/>+N 表示其他紀錄類型，選取日期可看完整內容</p>
  </section>
}
