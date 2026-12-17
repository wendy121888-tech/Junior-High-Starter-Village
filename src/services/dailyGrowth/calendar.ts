import { addCalendarDays, requireDate } from './dateUtils.ts'

export const weekdays = ['一', '二', '三', '四', '五', '六', '日']
export const englishDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function isLeapYear(year: number) {
  if (!Number.isInteger(year) || year < 1 || year > 9999) throw new RangeError('Invalid year')
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
}

export function dateKey(year: number, month: number, day: number) {
  if (![year, month, day].every(Number.isInteger)) throw new RangeError('Invalid date')
  const key = [year, month, day].map((n, i) => String(n).padStart(i ? 2 : 4, '0')).join('-')
  requireDate(key)
  return key
}

export function daysInMonth(year: number, month: number) {
  dateKey(year, month, 1)
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
}

// Monday = 0. UTC is only used to look up a civil weekday, never to read "today".
export function weekday(date: string) {
  requireDate(date)
  return (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7
}

export function shiftMonth(month: string, step: -1 | 1) {
  requireDate(month + '-01')
  const [y, m] = month.split('-').map(Number)
  const index = y * 12 + m - 1 + step
  return dateKey(Math.floor(index / 12), index % 12 + 1, 1).slice(0, 7)
}

export function monthCells(month: string): (string | null)[] {
  const offset = weekday(month + '-01')
  const [y, m] = month.split('-').map(Number)
  const length = daysInMonth(y, m)
  return Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, i) =>
    i < offset || i >= offset + length ? null : dateKey(y, m, i - offset + 1))
}

export function relativeDate(date: string, today: string) {
  requireDate(date)
  requireDate(today)
  return date === today ? 'today' : date < today ? 'past' : 'future'
}

export function dateLabel(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return `${year} 年 ${month} 月 ${day} 日 星期${weekdays[weekday(date)]}`
}

export function arrowTarget(date: string, key: string) {
  const delta = new Map([['ArrowLeft', -1], ['ArrowRight', 1], ['ArrowUp', -7], ['ArrowDown', 7]]).get(key)
  if (!delta) return
  requireDate(date)
  try { return addCalendarDays(date, delta) } catch { return date }
}
