import type { KeyboardEvent } from 'react'
import { dateLabel, relativeDate } from '../services/dailyGrowth/calendar'

interface Props {
  tags: { icon: string; label: string; count?: number }[]
  date: string
  today: string
  selected: boolean
  weekend: boolean
  active: boolean
  select: (date: string) => void
  navigate: (event: KeyboardEvent<HTMLButtonElement>, date: string) => void
}

export function CalendarDayCell({ tags, date, today, selected, weekend, active, select, navigate }: Props) {
  const status = relativeDate(date, today)
  const current = status === 'today'
  const color = selected ? 'bg-[#2E6F5E] text-white hover:bg-[#235749]' :
    weekend ? 'bg-orange-50 text-orange-900 hover:bg-orange-100' : 'bg-stone-50 text-stone-800 hover:bg-emerald-100'
  return <button type="button" data-date={date} tabIndex={active ? 0 : -1}
    aria-label={dateLabel(date) + (current ? '，今天' : status === 'future' ? '，未來' : '，過去') + tags.map(tag => '，' + tag.label).join('')}
    aria-current={current ? 'date' : undefined} aria-pressed={selected}
    onClick={() => select(date)} onKeyDown={event => navigate(event, date)}
    className={`relative min-w-0 rounded-lg py-2 text-sm font-bold tabular-nums sm:rounded-xl sm:text-base min-h-14 sm:min-h-20 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-sky-800 motion-safe:transition-colors ${color} ${current ? 'ring-2 ring-offset-1 ring-orange-600' : ''}`}>
    <span className="block">{Number(date.slice(-2))}</span>
    <span aria-hidden="true" className="flex flex-wrap items-center justify-center text-[10px] sm:gap-0.5 sm:text-[11px] lg:text-[11px]">
      {tags.length > 0 && <>
        <span className="sm:hidden">{tags[0].icon}{tags.length > 1 ? '+' + (tags.length - 1) : ''}</span>
        {tags.map(({ icon, count }) =>
          <span key={icon} className="hidden whitespace-nowrap sm:inline">
            {icon}{count && (count > 9 ? '9+' : count)}
          </span>)}
      </>}
    </span>
    {selected && <span aria-hidden="true" className="absolute bottom-1 left-1/2 h-0.5 w-3 -translate-x-1/2 rounded bg-current"/>}
    {status === 'future' && <span aria-hidden="true" className="absolute right-1 top-1 size-1.5 rounded-full border border-current"/>}
  </button>
}
