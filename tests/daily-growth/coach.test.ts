import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHmac,randomBytes} from 'node:crypto'
import {respond,validCard,acceptable,describe,type Signal} from '../../src/services/coach.ts'
import {account,serve,reserve,policy} from '../../server/coach.ts'
import handler from '../../api/companion.ts'

const signal=new AbortController().signal
const card:Signal={mode:'socratic',mentor:'mili',topic:'time',stage:'start'}
const key=randomBytes(32).toString('hex')
const now=Math.floor(Date.now()/1000)
const ticket=randomBytes(18).toString('hex')+'.'+(now+600)
const cookie='__Host-coach='+ticket+'.'+createHmac('sha256',key).update(ticket).digest('base64url')
const origin='https://example.invalid'
const env={COACH_SESSION_SECRET:key,COACH_ORIGIN:origin,COMPANION_ENABLED:'true',COACH_PROJECT:'fake',COACH_EMAIL:'fake',COACH_PRIVATE_KEY:'fake'}
const req={method:'POST',headers:{origin,cookie,'content-type':'application/json','content-length':'75'},body:card}
const mock=async()=>'你想先試試哪一步？'
const ok=async()=>1
test('context follows topic and changes strategy without forwarding text',()=>{
  const first=respond('我的作業寫不完','qing','socratic',[])
  const next=respond('還是不行','qing','socratic',[first])
  assert.equal(next.signal?.topic,'homework')
  assert.equal(next.signal?.stage,'stuck')
  assert.notEqual(first.answer,next.answer)
  assert.ok(!JSON.stringify(next.signal).includes('還是'))
})
test('three roles and two modes',()=>{
  const answers=['qing','zhe','mili'].map(k=>respond('今天很累',k as Signal['mentor'],'treehole',[]).answer)
  assert.equal(new Set(answers).size,3)
  assert.notEqual(answers[0],respond('今天很累','qing','socratic',[]).answer)
})
test('safety blocks text and voice signals',()=>{
  for(const text of ['想消失','我現在就要傷害自己。','不 想 活','我被霸凌','救命'])for(const voice of [true,false])
    assert.equal(respond(text,'qing','treehole',[],voice).signal,undefined)
})
test('summary opt-in excludes nonnumeric fields and unapproved keys',()=>{
  assert.ok(validCard(card))
  const weekly={...card,mode:'weekly',counts:[0,1,2,3,4]}
  assert.ok(validCard(weekly))
  for(const counts of [undefined,[],[0,0,0,0,0],[0,1,2,3,'name'],[0,1,2,-1,3],[0,0,0,0,Infinity]])assert.ok(!validCard({...weekly,counts}))
  for(const k of ['history','raw','image','name','__proto__','topic','mode','mentor'])assert.ok(!validCard({...card,[k]:'constructor'}))
})
test('endpoint closed before payload access',async()=>{
  assert.equal(typeof handler,'function')
  assert.equal((await serve({...req,get body(){throw Error()}},signal,{},ok,mock)).status,503)
  assert.equal((await serve({...req,headers:{}},signal,env,ok,mock)).status,403)
  assert.equal((await serve({...req,headers:{origin}},signal,env,ok,mock)).status,401)
})
test('signed session expiry and tampering',()=>{
  assert.ok(account(cookie,key,now))
  assert.ok(!account(cookie,key,now+601))
  assert.ok(!account(cookie+'a',key,now))
  assert.ok(!account(cookie,key+'x',now))
})
test('payload size and unknown keys denied before quota',async()=>{
  const quota=async()=>assert.fail()
  assert.equal((await serve({...req,headers:{...req.headers,'content-length':'5000'}},signal,env,quota,mock)).status,413)
  assert.equal((await serve({...req,body:{...card,raw:'private'}},signal,env,quota,mock)).status,400)
})
test('shared limiter sends one script with pseudonymous keys and three budgets',async()=>{
  const id=account(cookie,key,now)!
  const result=await reserve(id,signal,{UPSTASH_REDIS_REST_URL:'https://fake.upstash.io',UPSTASH_REDIS_REST_TOKEN:'fake'},async(_,opts)=>{
    const body=String(opts?.body)
    assert.ok(!body.includes(ticket))
    const command=JSON.parse(body)
    assert.equal(command[0],'EVAL')
    assert.equal(command[3],'{coach}:live')
    assert.deepEqual(command.slice(-3),[5,30,300])
    return Response.json({result:1})
  })
  assert.equal(result,1)
})
test('blocked, unavailable and aborted requests cannot reach provider',async()=>{
  let calls=0
  const generate=async()=>{calls++;return mock()}
  for(const n of [-1,0])assert.equal((await serve(req,signal,env,async()=>n,generate)).status,n===0?429:503)
  assert.equal((await serve(req,AbortSignal.abort(),env,ok,generate)).status,503)
  assert.equal(calls,0)
})
test('provider receives preview only and errors are redacted',async()=>{
  assert.equal(policy.tokens,256)
  const result=await serve(req,signal,env,ok,async prompt=>prompt===describe(card)?mock():undefined)
  assert.equal(result.status,200)
  assert.deepEqual(await serve(req,signal,env,ok,async()=>{throw Error('private')}),{status:503})
})
test('output guard',async()=>{
  for(const text of ['https://fake.invalid','請提供你的電話','你有憂鬱症','我想死','你考了100分','字'.repeat(400)]){
    assert.ok(!acceptable(text))
    assert.equal((await serve(req,signal,env,ok,async()=>text)).status,503)
  }
})
