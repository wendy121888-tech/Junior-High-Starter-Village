import { useEffect, useState } from 'react'
import { Sun } from 'lucide-react'
import { dateLabel, englishDays, weekday } from '../services/dailyGrowth/calendar'

function time() {
  const now = new Date()
  return [now.getHours(), now.getMinutes(), now.getSeconds()].map(n => String(n).padStart(2, '0')).join(':')
}

export function LiveDateTime({ today }: { today: string }) {
  const [value, setValue] = useState(time)
  useEffect(() => {
    const sync = () => setValue(time())
    const timer = window.setInterval(sync, 1000)
    window.addEventListener('focus', sync)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', sync)
    }
  }, [])
  const [date, day] = dateLabel(today).split(' 星期')
  return <section aria-label="當地日期與時間" className="relative isolate flex flex-wrap items-center justify-between gap-2 overflow-hidden rounded-3xl bg-[#205948] px-5 py-4 text-white sm:px-7">
    <svg aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 h-full w-3/5 opacity-60" viewBox="0 0 500 120" preserveAspectRatio="none">
      <path fill="#41826a" d="M0 120Q120 15 240 80T500 40V120Z"/>
      <path fill="#32745e" d="M100 120Q200 48 295 85T500 20V120Z"/>
    </svg>
    <div className="flex items-center gap-3">
      <Sun aria-hidden="true" className="size-8 text-amber-200"/>
      <div><time dateTime={today} className="font-bold sm:text-lg">{date}</time>
        <p className="text-sm text-emerald-50">星期{day} <span lang="en">{englishDays[weekday(today)]}</span></p>
      </div>
    </div>
    <time aria-live="off" dateTime={value} className="text-2xl font-semibold tracking-wide tabular-nums sm:text-4xl">{value}</time>
  </section>
}
