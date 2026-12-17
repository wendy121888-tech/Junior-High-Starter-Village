import { localCalendarDate } from '../transitionInsights/actionEvidence.ts'
import { isCalendarDate } from '../transitionInsights/contextAdapter.ts'

export function isValidDateKey(value: unknown): value is string {
  return isCalendarDate(value) && !value.startsWith('0000')
}

export function requireDate(value: unknown): asserts value is string {
  if (!isValidDateKey(value)) throw new RangeError('Invalid calendar date')
}

export function getLocalDateKey(now: Date): string {
  const key = localCalendarDate(now)
  requireDate(key)
  return key
}

export function isFutureDate(date: string, today: string) {
  requireDate(date)
  requireDate(today)
  return date > today
}

// UTC here is only a Gregorian arithmetic workspace, never the user's clock.
export function addCalendarDays(date: string, offset: number) {
  requireDate(date)
  if (!Number.isSafeInteger(offset)) throw new RangeError('Invalid day offset')
  const cursor = new Date(date + 'T00:00:00Z')
  cursor.setUTCDate(cursor.getUTCDate() + offset)
  const key = cursor.toISOString().split('T')[0]
  requireDate(key)
  return key
}

export function getWeekRange(date: string) {
  requireDate(date)
  const weekday = new Date(date + 'T00:00:00Z').getUTCDay()
  const start = addCalendarDays(date, -((weekday + 6) % 7))
  return { start, end: addCalendarDays(start, 6) }
}
