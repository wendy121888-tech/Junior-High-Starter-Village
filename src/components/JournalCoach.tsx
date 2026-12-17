import {useEffect,useMemo,useRef,useState} from 'react'
import {buildVisionMockReply,type VisionSceneExample,type VisionSceneResult} from '../services/aiService'
import {MENTOR_LIST,MENTORS,type MentorId} from '../data/mentors'
import type {GrowthStoreV2} from '../types/dailyGrowth'
import {analyzeGrowth,rangeFor,type GrowthAnalysis} from '../services/dailyGrowth/growthAnalysis'
import {respond,type Turn} from '../services/coach'
import {researchDemo} from '../release'
import {CoachSuggestion,sheet} from './CoachSuggestion'

type Mode='socratic'|'treehole'
export default function JournalCoach({store,today,breathe}:{store:GrowthStoreV2;today:string;breathe:()=>void}){
  const [id,choose]=useState<MentorId>('qing')
  const [mode,switchTo]=useState<Mode>('socratic')
  const [session,reset]=useState(0)
  const {actions}=useMemo(()=>analyzeGrowth(store,today,rangeFor(today,'seven')),[store,today])
  return <section className="cf">
    <style>{sheet}</style>
    <div className="cf-row"><h2>陪練與樹洞</h2>
      <div><button aria-pressed={mode==='socratic'} onClick={()=>switchTo('socratic')}>學習陪練</button>
      <button aria-pressed={mode==='treehole'} onClick={()=>switchTo('treehole')}>樹洞談心室</button></div></div>
    {MENTOR_LIST.map(m=><button key={m.id} aria-pressed={m.id===id} onClick={()=>choose(m.id)}>
      <img src={m.avatarIdleUrl} alt=""/>{m.name}</button>)}
    <p><strong>{MENTORS[id].role}</strong>　{MENTORS[id].introduction}</p>
    <small>校園學習模式 · 依本機規則回饋，未使用生成式 AI。暫留最近六輪，切換角色、模式或離開就清除。請省略姓名與聯絡方式。</small>
    <Conversation key={id+mode+session} id={id} mode={mode} actions={actions} clear={()=>reset(s=>s+1)}/>
    <Breath done={breathe}/>
  </section>
}

function Conversation({id,mode,actions,clear}:{id:MentorId;mode:Mode;actions:GrowthAnalysis['actions'];clear:()=>void}){
  const [history,save]=useState<Turn[]>([])
  const [draft,edit]=useState('')
  const [voice,heard]=useState(false)
  const [listening,listen]=useState(false)
  const [notice,notify]=useState('')
  const mic=useRef<SpeechRecognitionLike|null>(null)
  const last=history.at(-1)
  const warning=useMemo(()=>draft.trim()?respond(draft,id,mode,history,voice):undefined,[draft,id,mode,history,voice])
  const risk=warning&&!warning.signal
  const end=useRef<HTMLDivElement>(null)
  useEffect(()=>()=>{const r=mic.current;mic.current=null;r?.stop();window.speechSynthesis?.cancel()},[])
  useEffect(()=>{if(history.length)end.current?.scrollIntoView({block:'nearest'})},[history])
  function speak(){
    if(!last||!window.speechSynthesis)return notify('此瀏覽器不支援朗讀。')
    speechSynthesis.cancel()
    const utterance=new SpeechSynthesisUtterance(last.answer)
    utterance.lang='zh-TW';utterance.pitch=MENTORS[id].pitch;utterance.rate=MENTORS[id].rate
    speechSynthesis.speak(utterance)
  }
  function record(){
    const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
    if(!Recognition)return notify('此瀏覽器無法辨識語音，請輸入文字。')
    try{
      window.speechSynthesis?.cancel()
      const r=new Recognition()
      mic.current=r;r.lang='zh-TW';r.interimResults=false;r.continuous=false
      r.onresult=e=>{
        if(mic.current!==r)return
        const raw=Array.from(e.results,v=>v[0].transcript).join('')
        edit(raw);heard(true);notify('已轉成草稿，請檢查或修改後再送出。')
      }
      r.onerror=()=>{if(mic.current===r)notify('無法辨識，請確認麥克風權限或改用文字。')}
      r.onend=()=>{if(mic.current===r){mic.current=null;listen(false)}}
      listen(true);notify('正在聆聽…');r.start()
    }catch{listen(false);mic.current=null;notify('無法啟動麥克風。')}
  }
  return <>
    <div aria-live="polite">{history.map((t,i)=><div key={i}>
      <p className="cf-me">{t.question}</p>
      <blockquote><strong>{MENTORS[id].name} · 本地{t.signal?'回饋':'安全提醒'}</strong><p>{t.answer}</p></blockquote>
    </div>)}</div>
    {researchDemo && last?.signal&&!draft&&!listening&&!history.some(t=>!t.signal)&&
      <CoachSuggestion key={JSON.stringify(actions)} actions={actions} signal={last.signal}/>}
    <div ref={end}/>
    <form onSubmit={e=>{
      e.preventDefault()
      if(!warning||listening||draft.length>500)return
      window.speechSynthesis?.cancel()
      save([...history.slice(-5),warning]);edit('');heard(false);notify('')
    }}>
      <textarea aria-label="對話草稿" rows={3} disabled={listening} maxLength={500} value={draft}
        placeholder={mode==='socratic'?'哪個步驟卡住了？':'今天想聊些什麼？'} onChange={e=>edit(e.target.value)}/>
      {risk&&<p role="alert">{warning.answer}</p>}
      <div className="cf-row"><button className="cf-go" disabled={!warning||listening||draft.length>500}>{voice?'確認語音草稿':'送出到本地'}</button>
      <span>{draft.length} / 500</span><button type="button" onClick={clear}>清除對話</button></div>
    </form>
    <p role="status">{notice}</p>
    <small>語音辨識與朗讀可能經瀏覽器外部服務處理。請勿錄入私人資訊。</small><br/>
    {listening?<button onClick={()=>mic.current?.stop()}>停止收音</button>:<button disabled={!!draft} onClick={record}>語音草稿</button>}
    <button disabled={!last} onClick={speak}>朗讀本地回覆</button><button onClick={()=>window.speechSynthesis?.cancel()}>停止朗讀</button>
    <Photo blocked={!!risk||history.some(t=>!t.signal)}/>
  </>
}

function Photo({blocked}:{blocked:boolean}){
  const [url,show]=useState('')
  const [error,warn]=useState('')
  const version=useRef(0)
  useEffect(()=>()=>{version.current++},[])
  useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url])
  async function preview(file:File){
    const current=++version.current
    show('');warn('')
    try{
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>4*1024*1024)throw Error()
      const image=await createImageBitmap(file)
      const canvas=document.createElement('canvas')
      try{
        if(image.width*image.height>16000000)throw Error()
        const scale=Math.min(1,1024/Math.max(image.width,image.height))
        canvas.width=Math.max(1,image.width*scale);canvas.height=Math.max(1,image.height*scale)
        canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height)
      }finally{image.close()}
      const blob=await new Promise<Blob|null>(ok=>canvas.toBlob(ok,'image/png'))
      if(!blob)throw Error()
      if(current===version.current)show(URL.createObjectURL(blob))
    }catch{if(current===version.current)warn('無法預覽，請確認格式、容量與圖片尺寸。')}
  }
  return <details><summary>圖片參照 · 僅本機預覽</summary>
    <p>不會辨識或上傳。可看著圖片，在上方描述你的問題。請避開人臉、姓名與私人照片。</p>
    <label>JPG、PNG、WebP · 4 MB、1600 萬畫素以內<br/>
    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{
      const file=e.target.files?.[0];e.target.value='';if(file)void preview(file)
    }}/></label>
    {error&&<p role="alert">{error}</p>}
    {url&&<><img className="cf-photo" src={url} alt="本機參照"/><button onClick={()=>{version.current++;show('')}}>移除圖片</button></>}
    {!blocked&&<Examples key={url}/>}
  </details>
}

function Examples(){
  const [sample,set]=useState<VisionSceneResult>()
  const [loading,busy]=useState(false)
  const [failed,fail]=useState(false)
  const request=useRef(0)
  useEffect(()=>()=>{request.current++},[])
  async function example(scene:VisionSceneExample){
    const token=++request.current
    busy(true);fail(false);set(undefined)
    try{
      // Only a scene enum. The existing helper stays on its keyless mock branch.
      const draft=await buildVisionMockReply(scene)
      if(token===request.current)set(draft)
    }catch{if(token===request.current)fail(true)}
    finally{if(token===request.current)busy(false)}
  }
  return <div>
    <p>本機模擬範例 · 與所選圖片無關</p>
    <button disabled={loading} onClick={()=>example('exam')}>考卷範例</button>
    <button disabled={loading} onClick={()=>example('contact')}>聯絡簿範例</button>
    <button disabled={loading} onClick={()=>example('schedule')}>課表範例</button>
    <div role="status">{loading?'準備範例中…':failed?'暫時無法顯示範例。':sample&&
      <blockquote><strong>模擬內容</strong><p>{sample.summary}</p>{sample.caution}
        {sample.actions.map(a=><p key={a}>• {a}</p>)}</blockquote>}</div>
  </div>
}

function Breath({done}:{done:()=>void}){
  const [left,tick]=useState(120)
  const [running,start]=useState(false)
  useEffect(()=>{
    if(!running)return
    const timer=setInterval(()=>tick(n=>Math.max(0,n-1)),1000)
    return ()=>clearInterval(timer)
  },[running])
  useEffect(()=>{if(running&&!left){start(false);done()}},[left,running,done])
  return <blockquote><strong>兩分鐘呼吸練習　</strong>
    {running?<>{left} 秒 · {(120-left)%10<4?'輕輕吸氣':'慢慢吐氣'} <button onClick={()=>{start(false);tick(120)}}>結束練習</button></>
    :<>{!left&&'練習完成，保存情形請見手帳。'}<button onClick={()=>{tick(120);start(true)}}>開始呼吸練習</button></>}</blockquote>
}
