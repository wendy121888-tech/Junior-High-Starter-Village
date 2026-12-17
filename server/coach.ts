import type {IncomingMessage,ServerResponse} from 'node:http'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { validCard, describe, acceptable } from '../src/services/coach.ts'

export const policy={model:'gemini-3.1-flash-lite',tokens:256,bytes:384,minute:5,day:30,global:300}
// Trusted login issues __Host-coach=opaque.expSeconds.base64url(HMAC-SHA256(opaque.expSeconds))
// Secure, HttpOnly, SameSite=Strict, Path=/, no Domain. Never issue from the SPA.
export function account(cookie:string,key:string,now:number){
  const match=/(?:^|;\s*)__Host-coach=([\w-]{22,64})\.(\d{10})\.([\w-]{43})(?:;|$)/.exec(cookie)
  if(!match||key.length<32||+match[2]<=now||+match[2]>now+900)return
  const sign=(s:string)=>createHmac('sha256',key).update(s).digest('base64url')
  if(timingSafeEqual(Buffer.from(sign(match[1]+'.'+match[2])),Buffer.from(match[3])))return sign('quota:'+match[1])
}
// A single Redis primary. Fail closed unless the operator explicitly sets {coach}:live to 1.
const lua=`
if redis.call('GET',KEYS[1]) ~= '1' then return -1 end
for i=2,4 do
 if tonumber(redis.call('GET',KEYS[i]) or '0')>=tonumber(ARGV[i-1]) then return 0 end
end
for i=2,4 do
 if redis.call('INCR',KEYS[i])==1 then redis.call('EXPIRE',KEYS[i],i==2 and 120 or 172800) end
end
return 1`
export async function reserve(id:string,signal:AbortSignal,env:NodeJS.ProcessEnv,send=fetch){
  const url=env.UPSTASH_REDIS_REST_URL
  if(!url||!/^https:\/\/[a-z0-9-]+\.upstash\.io\/?$/.test(url)||!env.UPSTASH_REDIS_REST_TOKEN)return -1
  const now=Date.now(), day=Math.floor(now/86400000)
  const r=await send(url,{method:'POST',redirect:'error',signal,headers:{Authorization:'Bearer '+env.UPSTASH_REDIS_REST_TOKEN,'Content-Type':'application/json'},
    body:JSON.stringify(['EVAL',lua,4,'{coach}:live','{coach}:m:'+id+':'+Math.floor(now/60000),'{coach}:d:'+id+':'+day,'{coach}:all:'+day,policy.minute,policy.day,policy.global])})
  return r.ok?(await r.json()).result:-1
}
export async function model(prompt:string,signal:AbortSignal,env:NodeJS.ProcessEnv){
  const {GoogleGenAI}=await import('@google/genai')
  const client=new GoogleGenAI({vertexai:true,project:env.COACH_PROJECT,location:'global',
    googleAuthOptions:{credentials:{client_email:env.COACH_EMAIL,private_key:env.COACH_PRIVATE_KEY?.replace(/\\n/g,'\n')}},
    httpOptions:{timeout:9000,retryOptions:{attempts:1}}})
  signal.throwIfAborted()
  const response=await client.models.generateContent({model:policy.model,contents:prompt,config:{
    abortSignal:signal,maxOutputTokens:policy.tokens,
    systemInstruction:'你是國中學習夥伴。只用繁體中文短句，依角色和階段回應。樹洞先同理，陪練用鷹架提問，週報依行動分布建議下週練習。用自我調節的計畫、監控、反思，提出一個可做的小步驟和一個開放問題。不要重述數字、斷言學生經歷、評價能力、診斷、引用研究、索取個資或給連結。限一百字。'
  }})
  return response.candidates?.[0]?.finishReason==='STOP'?response.text:undefined
}
export async function serve(req:{method?:string;headers:import('node:http').IncomingHttpHeaders;body?:unknown},signal:AbortSignal,env=process.env,quota=reserve,generate=model){
  try{
    if(env.COMPANION_ENABLED!=='true')return {status:503}
    if(req.method!=='POST'||!env.COACH_ORIGIN?.startsWith('https://')||req.headers.origin!==env.COACH_ORIGIN)return {status:403}
    const id=account(req.headers.cookie??'',env.COACH_SESSION_SECRET??'',Math.floor(Date.now()/1000))
    if(!id)return {status:401}
    const length=Number(req.headers['content-length'])
    if(!Number.isInteger(length)||length<1||length>policy.bytes||req.headers['content-encoding']||!/^application\/json(;\s*charset=utf-8)?$/i.test(req.headers['content-type']??''))return {status:413}
    const card=req.body
    if(!validCard(card)||Buffer.byteLength(JSON.stringify(card))>policy.bytes)return {status:400}
    if(!env.COACH_PROJECT||!env.COACH_EMAIL||!env.COACH_PRIVATE_KEY)return {status:503}
    const result=await quota(id,signal,env)
    if(result!==1)return {status:result===0?429:503}
    signal.throwIfAborted()
    const text=await generate(describe(card),signal,env)
    if(!signal.aborted&&acceptable(text))return {status:200,text,source:'gemini'}
  }catch{ /* Never forward provider errors or request contents. */ }
  return {status:503}
}

// For a separately reviewed adult research deployment only. No school route imports this module.
export async function researchHandler(req:IncomingMessage,res:ServerResponse){
  const controller=new AbortController()
  res.once('close',()=>controller.abort())
  const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('Content-Type','application/json')
  const outcome=await Promise.race([serve(req,signal),new Promise<{status:number}>(resolve=>
    signal.addEventListener('abort',()=>resolve({status:504}),{once:true}))])
  if(!res.destroyed){res.statusCode=outcome.status;res.end(JSON.stringify(outcome))}
}
