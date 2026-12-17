import type { GradeEntry, GrowthStoreV2 } from '../../types/dailyGrowth.ts'
import type { RadarDimensionKey } from '../../types/village.ts'
import { addCalendarDays, getWeekRange, requireDate } from './dateUtils.ts'
import { selectScorableActions } from './scoring.ts'
import { selectDateRange } from './selectors.ts'
import { breathingId } from './compatibility.ts'

// Derived display policy, independent of persisted action metadata.
export const xpPolicy = Object.freeze({
  version: 1, action: 10, perDimension: 3, dailyActionLimit: 150,
  progress: 10, dailyProgressLimit: 1, levelSize: 100,
})
export const axes = ['time','comprehension','homework','resilience','social'] as const
export type Range = { start:string; end:string }
export type Preset = 'today'|'seven'|'thirty'|'week'|'previous'
export function rangeFor(today:string, mode:Preset):Range {
  if (mode==='week' || mode==='previous') return getWeekRange(mode==='week'?today:addCalendarDays(today,-7))
  return {start:addCalendarDays(today,mode==='today'?0:mode==='seven'?-6:-29),end:today}
}
function counts() {
  return {time:0,comprehension:0,homework:0,resilience:0,social:0}
}

export function dailyCredits(store:GrowthStoreV2, date:string) {
  const actions = counts()
  let independent = 0
  for (const row of selectScorableActions(store,date) ?? []) {
    if (row.key.startsWith(date+':action:')) actions[row.dimension]++
    else independent++
  }
  const credited = axes.reduce((n,key)=>n+Math.min(actions[key],xpPolicy.perDimension),0)
  const actionXP = Math.min(credited*xpPolicy.action,xpPolicy.dailyActionLimit)
  const progressXP = Math.min(independent,xpPolicy.dailyProgressLimit)*xpPolicy.progress
  return { actions, independent, actionXP, progressXP, xp:actionXP+progressXP }
}

export function lifetime(store:GrowthStoreV2, today:string) {
  requireDate(today)
  const xp = Object.keys(store.days).reduce((n,date)=>date<=today?n+dailyCredits(store,date).xp:n,0)
  const within = xp % xpPolicy.levelSize
  return { xp, legacy:store.legacy?.xp, level:1+Math.floor(xp/xpPolicy.levelSize),
    within, remaining:xpPolicy.levelSize-within }
}

export type Result = GradeEntry & {date:string; percent:number}
export function gradeSeries(rows:Result[], subject='', assessment='') {
  const groups = new Map<string,Result[]>()
  for (const row of rows) {
    if ((subject && row.subject!==subject) || (assessment && row.assessmentType!==assessment)) continue
    const key = JSON.stringify([row.subject,row.assessmentType])
    if (!groups.has(key)) groups.set(key,[])
    groups.get(key)!.push(row)
  }
  return [...groups.values()]
}

export function analyzeGrowth(store:GrowthStoreV2, today:string, range:Range) {
  requireDate(today)
  const actions = counts()
  let actionXP=0, progressXP=0, moodEntries=0, activeDays=0, regulation=0
  const moods = new Map<string,number>()
  const grades: Result[] = []
  const progress: {date:string;text:string;linked:boolean;legacy:boolean}[] = []
  const logs: {source:'task'|'custom';dimension:RadarDimensionKey;occurredOn:string}[] = []
  const datedStarterItems: {occurredOn:string}[] = []
  for (const day of selectDateRange(store,range.start,range.end)) {
    const date=day.date
    if (date>today) continue
    const credits=dailyCredits(store,date)
    actionXP+=credits.actionXP
    progressXP+=credits.progressXP
    for (const key of axes) actions[key]+=credits.actions[key]
    if (credits.actionXP || day.smallProgress.length || day.grades.length || day.emotions.length) activeDays++
    const seen = new Set<string>()
    for (const row of day.actions) {
      const id=row.creditId??row.id
      if (!row.completed || seen.has(id)) continue
      seen.add(id)
      if (row.dimension==='resilience' && (id===breathingId || row.id==='preset:resilience:regulate')) regulation++
      logs.push({source:'task',dimension:row.dimension,occurredOn:date})
    }
    for (const row of day.smallProgress) {
      progress.push({date,text:row.text,linked:!!row.linkedActionId,legacy:!!row.legacyId})
      if (!row.linkedActionId && !row.legacyId) logs.push({source:'custom',dimension:row.dimension,occurredOn:date})
    }
    for (const row of day.grades) grades.push({...row,date,percent:row.score/row.maxScore*100})
    for (const row of day.emotions) {
      moodEntries++
      for (const mood of row.emotionIds) moods.set(mood,(moods.get(mood)??0)+1)
    }
    for (const _ of day.starterEvidence) datedStarterItems.push({occurredOn:date})
  }
  // Only this minimal projection may enter the existing local education service.
  const records={provenance:'verified_real' as const,logs,datedStarterItems,
    period:{startDate:range.start,endDate:range.end}}
  return {actions,actionXP,progressXP,activeDays,grades,progress,moods,moodEntries,regulation,records,
    total:axes.reduce((n,k)=>n+actions[k],0)}
}
export type GrowthAnalysis = ReturnType<typeof analyzeGrowth>
