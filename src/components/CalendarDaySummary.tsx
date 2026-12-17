import { dateLabel, daySummary, moodLabels, relativeDate, type GrowthStoreV2 } from '../services/dailyGrowth'
import { DailyEventList } from './DailyEventList'
import type { ComponentProps } from 'react'

interface Props extends Omit<ComponentProps<typeof DailyEventList>, 'events'> {
  date: string
  today: string
  store: GrowthStoreV2
}

export function CalendarDaySummary({ date, today, store, ...editor }: Props) {
  const status = relativeDate(date, today)
  const { tasks, grades, moods, progress, events } = daySummary(store, date, today)
  const labels = [
    tasks && '✓ 完成任務 ' + tasks + ' 項',
    grades && '📚 成績 ' + grades + ' 筆',
    ...moods.map(m => moodLabels[m]),
    progress && '★ 有小進步',
  ].filter(Boolean)
  return <section aria-label="單日摘要" className="min-w-0 rounded-3xl border-t-4 border-[#E8A15B] bg-white p-4 shadow-xs sm:p-6">
    <h2 aria-live="polite" className="flex flex-wrap items-center gap-2 font-bold text-emerald-900 sm:text-lg">
      {dateLabel(date)}
      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs">{{today:'今天',past:'歷史紀錄',future:'未來規劃'}[status]}</span>
    </h2>
    {status === 'future' ? <p className="mt-2 text-sm text-stone-600">這一天尚未到來，可以先安排行程。</p> :
      labels.length ? <ul className="mt-3 flex flex-wrap gap-2">{labels.map(label =>
        <li key={String(label)} className="rounded-xl bg-[var(--bg-warm-soft)] px-3 py-2 text-sm font-semibold">{label}</li>)}</ul>
      : <p className="mt-2 text-sm text-stone-600">還沒有成長紀錄，從一件小事開始吧。</p>}
    <DailyEventList date={date} events={events} {...editor}/>
  </section>
}
