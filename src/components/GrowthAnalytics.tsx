import {researchDemo} from '../release'
import {CoachSuggestion} from './CoachSuggestion'
import { useMemo, useState } from 'react'
import { ChartNoAxesCombined, Sprout } from 'lucide-react'
import type { GrowthStoreV2 } from '../types/dailyGrowth'
import { emotionIds } from '../types/dailyGrowth'
import { moodLabels } from '../services/dailyGrowth/calendarSummary'
import { isValidDateKey } from '../services/dailyGrowth/dateUtils'
import { analyzeGrowth, axes, gradeSeries, lifetime, rangeFor, xpPolicy,
  type GrowthAnalysis, type Preset, type Result } from '../services/dailyGrowth/growthAnalysis'
import { PrivateSuggestion, type TransitionWeeklyReport } from './TransitionWeeklyReport'
import { analyticsStyles } from './analyticsStyles'

const names = {time:'時間掌控',comprehension:'觀念理解',homework:'作業穩定',resilience:'情緒韌性',social:'社交探索'}
const tips = {
  time:'下週選一天，放學前先寫下回家最想完成的一件事。',
  comprehension:'下次複習時，闔上課本，用自己的話說出一個重點。',
  homework:'下一份作業交出前，留兩分鐘檢查有沒有漏答。',
  resilience:'下次感到累時，試著停下來伸展，再決定何時繼續。',
  social:'下週找一次機會，向幫過你的同學說出具體的感謝。',
}
const modes = {today:'今日',seven:'近七日',thirty:'近 30 日',week:'本週',previous:'上週',custom:'自選期間'}
type Props = {store:GrowthStoreV2;today:string;report?:typeof TransitionWeeklyReport}
function Radar({data}:{data:GrowthAnalysis}) {
  const max = Math.max(1,...Object.values(data.actions))
  function point(i:number,r:number) {
    const angle = 2*Math.PI*i/5
    return [150+Math.sin(angle)*r,130-Math.cos(angle)*r]
  }
  const polygon = (values:number[])=>values.map((v,i)=>point(i,v*86).join(',')).join(' ')
  return <section>
    <h3>我的成長雷達</h3>
    {data.total ? <>
      <svg role="img" aria-label="五大能力有效行動分布，詳細次數見下方" viewBox="0 0 300 250">
        {[1,.75,.5,.25].map(n=><polygon key={n} points={polygon(axes.map(()=>n))} fill="#f4f8f3" stroke="#bacfc3"/>)}
        {axes.map((k,i)=>{
          const [x,y]=point(i,86),[tx,ty]=point(i,118)
          return <g key={k}><line x1="150" y1="130" x2={x} y2={y} stroke="#aac3b4"/>
            <text x={tx} y={ty+5} textAnchor="middle" fill="#16463b" fontSize="13">{names[k]}</text></g>
        })}
        <polygon points={polygon(axes.map(k=>data.actions[k]/max))} stroke="#24664e" strokeWidth="2.5" fill="#36896244"/>
        {axes.map((k,i)=>{
          const [x,y]=point(i,86*data.actions[k]/max)
          return data.actions[k]>0 && <circle key={k} cx={x} cy={y} r="5" stroke="#16463b" strokeWidth="2" fill="#ffbf72"/>
        })}
      </svg>
      <div className="ga-counts">{axes.map(k=><div key={k}>{names[k]}<b>{data.actions[k] || '—'}</b></div>)}</div>
      <p>外圈為本期最多的 {max} 次，顯示實際行動次數。未記錄不代表能力不足或退步。</p>
    </> : <p>這段期間還沒有已完成的行動，先留白。</p>}
  </section>
}

const format = (v:number)=>Number(v.toFixed(1))
function Series({rows}:{rows:Result[]}) {
  const first=rows[0], last=rows[rows.length-1]
  const x=(i:number)=>44+292*i/(rows.length-1)
  const y=(value:number)=>14+(100-value)*1.04
  const change=format(last.percent-first.percent)
  return <div className="ga-series">
    <strong>{first.subject} · {first.assessmentType}</strong>
    {rows.length>1 ? <>
      <svg viewBox="0 0 360 156" role="img" aria-label={first.subject+' '+first.assessmentType+' 得分率，依紀錄順序，明細如下'}>
        {[0,50,100].map(v=><g key={v}><text x="2" y={y(v)+4} fontSize="11" fill="#495e53">{v}%</text>
          <line x1="40" x2="340" y1={y(v)} y2={y(v)} stroke="#cad9cf"/></g>)}
        <polyline points={rows.map((r,i)=>x(i)+','+y(r.percent)).join(' ')} strokeWidth="2.5" stroke="#267158" fill="none"/>
        {rows.map((r,i)=><circle key={i} cx={x(i)} cy={y(r.percent)} r="4" fill="#e8a15b" stroke="#16463b"><title>{r.date} · {format(r.percent)}%</title></circle>)}
        <text x="40" y="143" fontSize="12">{first.date}</text><text x="340" textAnchor="end" y="143" fontSize="12">{last.date}</text>
      </svg>
      <p>首筆 {format(first.percent)}% → 末筆 {format(last.percent)}%（{change>0?'+':''}{change} 個百分點）</p>
    </> : <p>{first.date} · {first.score} / {first.maxScore}（{format(first.percent)}%） · 單筆不判斷趨勢</p>}
    <details><summary>歷史紀錄 · {rows.length} 筆</summary>
      {rows.map((r,i)=><p key={i}>{r.date}　{r.score} / {r.maxScore}（{format(r.percent)}%）</p>)}
    </details>
  </div>
}

function Grades({rows}:{rows:Result[]}) {
  const [subject,setSubject]=useState('')
  const [assessment,setAssessment]=useState('')
  const series=gradeSeries(rows,subject,assessment)
  return <section><h3>學習成績趨勢</h3>
    {rows.length ? <>
      <div className="ga-controls">
        <label>科目<select value={subject} onChange={e=>setSubject(e.target.value)}>
          <option value="">全部科目</option>{[...new Set(rows.map(r=>r.subject))].map(s=><option key={s}>{s}</option>)}
        </select></label>
        <label>評量類型<select value={assessment} onChange={e=>setAssessment(e.target.value)}>
          <option value="">全部評量</option>{[...new Set(rows.map(r=>r.assessmentType))].map(s=><option key={s}>{s}</option>)}
        </select></label>
      </div>
      <p>按科目與評量分開，依日期及同日登錄順序排列。題目難度可能不同，得分率僅供回顧。</p>
      {series.map(group=><Series key={JSON.stringify([group[0].subject,group[0].assessmentType])} rows={group}/>)}
      {!series.length && <p>這個組合沒有紀錄。</p>}
    </> : <p>期間內尚無成績。</p>}
  </section>
}

function Moods({data}:{data:GrowthAnalysis}) {
  return <section><h3>心情與自我調節</h3>
    {data.moodEntries ? <>
      <p>共 {data.moodEntries} 筆心情紀錄 · 合計選取 {[...data.moods.values()].reduce((a,b)=>a+b,0)} 次</p>
      {emotionIds.map(m=>{
        const n=data.moods.get(m)
        return n && <div key={m} className="ga-mood"><span>{moodLabels[m]}</span>
          <progress max={data.moodEntries} value={n} aria-label={moodLabels[m]}/><b>{n} 次</b></div>
      })}
    </> : <p>沒有填寫心情的紀錄。</p>}
    <p>{data.regulation ? '呼吸或情緒調節練習共 '+data.regulation+' 次（同日合併）。':'尚無呼吸或情緒調節練習紀錄。'}</p>
    <p>心情可以複選，不評分。情緒韌性行動與心情分開統計。</p>
  </section>
}

function Review({data}:{data:GrowthAnalysis}) {
  const focus=axes.reduce((a,b)=>data.actions[b]>data.actions[a]?b:a)
  const latest=data.records.logs.at(-1)?.dimension
  const key=data.total ? focus : latest
  return <section><h3>每日小進步 · 僅自己看</h3>
    {data.progress.length ? data.progress.map((r,i)=><p className="ga-reflection" key={i}>
      <strong>{r.date}{r.legacy?' · 舊版':r.linked?' · 關聯反思':''}</strong><br/>{r.text}</p>) : <p>還沒有留下小進步。</p>}
    <div className="ga-tip"><h3>下週可以試試</h3>
      {key ? <p>延續「{names[key]}」的練習。{tips[key]}</p> :
        <p>挑一天記下一件做過的小事，想想什麼方法讓你比較容易開始。</p>}
    </div>
  </section>
}

export default function GrowthAnalytics({store,today,report:Report}:Props) {
  const weekly=!!Report
  const [mode,setMode]=useState<Preset|'custom'>(weekly?'week':'seven')
  const [custom,setCustom]=useState(()=>rangeFor(today,'seven'))
  const range=mode==='custom'?custom:rangeFor(today,mode)
  const {start,end}=range
  const stats=useMemo(()=>lifetime(store,today),[store,today])
  const data=useMemo(()=>isValidDateKey(start)&&isValidDateKey(end)&&start<=end
    ? analyzeGrowth(store,today,{start,end}):null,[store,start,end,today])
  const options:(Preset|'custom')[]=weekly?['week','previous','custom']:['today','seven','thirty','custom']
  const identity=[mode,start,end].join('/')
  const panel=<div className="ga-body">
    <div className="ga-controls">{options.map(k=><button type="button" key={k} aria-pressed={mode===k}
      onClick={()=>setMode(k)}>{modes[k]}</button>)}</div>
    {mode==='custom' && <div className="ga-controls">
      <label>開始日期<input type="date" value={start} onChange={e=>setCustom({...custom,start:e.target.value})}/></label>
      <label>結束日期<input type="date" value={end} onChange={e=>setCustom({...custom,end:e.target.value})}/></label>
    </div>}
    {!data ? <p role="alert">請選擇有效日期，結束日不能早於開始日。</p> : <>
      <p role="status">{start} 至 {end}{end>today?' · 只計至今天':''}</p>
      <div className="ga-summary">{data.activeDays ?
        <strong>{data.activeDays} 天有紀錄　·　{data.total} 項行動　·　{data.progress.length} 則小進步</strong>
        : <strong>這段期間還沒有成長紀錄。</strong>}
        {weekly && data.total>0 && <p>這段時間，你在{axes.filter(k=>data.actions[k]>0).map(k=>'「'+names[k]+'」').join('、')}留下了行動紀錄。</p>}
        <p>本期共 {data.actionXP+data.progressXP} XP　·　行動 {data.actionXP} XP　＋　獨立小進步 {data.progressXP} XP</p>
        <p>新版累計 {stats.xp} XP　·　舊版 XP {stats.legacy??'未知'}（另列）</p>
        <progress aria-label="本級累積 XP" value={stats.within} max={xpPolicy.levelSize}/>
        <p>等級 {stats.level}　·　距離下一級還有 {stats.remaining} XP</p>
        <details><summary>XP 規則 v{xpPolicy.version}</summary>
          <p>每項行動 {xpPolicy.action} XP，每構面每日最多 {xpPolicy.perDimension} 項，行動每日上限 {xpPolicy.dailyActionLimit} XP。獨立小進步每天另計一次 {xpPolicy.progress} XP。超過上限仍會列入行動次數。每 {xpPolicy.levelSize} XP 升一級。取消後重新計算。</p>
        </details>
      </div>
      <div className="ga-grid">
        <div><Radar data={data}/><Moods data={data}/></div>
        <div><Grades key={identity} rows={data.grades}/>{weekly && <Review data={data}/>}</div>
      </div>
    </>}
  </div>
  return <div className="ga">
    <style>{analyticsStyles}</style>
    {weekly ? <>
      <h2><Sprout aria-hidden/>個人成長週報</h2>{panel}
      {data && <div className="ga-support">
        <p>下方只可分享已授權的單一支持主題，不含手帳原文、成績或心情。切換期間會清空下方未送出的文字，分享需重新授權。</p>
        {PrivateSuggestion && <PrivateSuggestion.Provider value={researchDemo && data.total>0 && <CoachSuggestion key={identity+JSON.stringify(data.actions)} actions={data.actions}
          signal={{mode:'weekly',mentor:'qing',stage:'review',topic:'general'}}/>}>
          <Report key={identity+JSON.stringify(data.records)} actionRecords={data.records}/>
        </PrivateSuggestion.Provider>}
      </div>}
    </> : <details className="ga-open"><summary><ChartNoAxesCombined aria-hidden/> 我的成長雷達
      <b>Lv. {stats.level}　{stats.xp} XP</b></summary>{panel}</details>}
  </div>
}
