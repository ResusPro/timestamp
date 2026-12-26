import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const source=readFileSync(new URL('../index.html',import.meta.url),'utf8').match(/function startTimestamp[\s\S]*?startTimestamp\(\);/)[0]
async function start({org='',credential='',queue=[],status=200}={}){
 let result
 await runInNewContext(source,{
  localStorage:{getItem:()=>credential},getSessionId:()=>'',getPendingClear:()=>null,getPendingQueue:()=>queue,getCompletions:()=>({}),
  getOrganisation:()=>org,getUserName:()=>'',init:()=>result='logger',window:{location:{replace:url=>result=url}},
  navigator:{onLine:true},document:{body:{}},AbortSignal,fetch:async()=>({status})
 })
 return result
}
test('route fresh or revoked devices to access and preserve existing installations',async()=>{
 const access='https://timestamp-organisations.dr-nick.workers.dev/app/'
 assert.equal(await start(),access)
 assert.equal(await start({org:'Magpas',queue:[{}]}),access)
 assert.equal(await start({org:'DSAA'}),'logger')
 assert.equal(await start({credential:'test',status:401}),access)
 assert.equal(await start({credential:'test'}),access)
 assert.equal(await start({queue:[{}]}),'logger')
})
