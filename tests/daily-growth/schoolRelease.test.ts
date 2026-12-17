import test from 'node:test'
import assert from 'node:assert/strict'
import type {IncomingMessage,ServerResponse} from 'node:http'
import handler from '../../api/companion.ts'
import {researchDemo} from '../../src/release.ts'
import {readFileSync} from 'node:fs'

test('school build rejects research requests even with a stale enable flag',async t=>{
  assert.equal(researchDemo,false)
  const previous=process.env.COMPANION_ENABLED
  const send=t.mock.method(globalThis,'fetch',async()=>assert.fail())
  try {
    process.env.COMPANION_ENABLED='true'
    const req=new Proxy({},{get:()=>assert.fail('should not read request')}) as IncomingMessage
    let result=''
    const res={statusCode:0,setHeader(){},end(value:string){result=value}} as unknown as ServerResponse
    await handler(req,res)
    assert.equal(res.statusCode,503)
    assert.equal(JSON.parse(result).code,'external_ai_disabled')
    assert.equal(send.mock.callCount(),0)
  }finally{
    if(previous===undefined)delete process.env.COMPANION_ENABLED
    else process.env.COMPANION_ENABLED=previous
  }
})
test('school page restricts browser connections and loads no remote fonts',()=>{
  const html=readFileSync('index.html','utf8')
  assert.match(html,/connect-src 'self';/)
  assert.doesNotMatch(html,/https?:\/\//)
  assert.match(html,/國中新生村 V2.0/)
})
