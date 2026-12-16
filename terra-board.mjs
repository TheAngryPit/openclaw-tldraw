import {choose} from './picker-fixture.mjs'
import {writeFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
export async function run({a,b,plans,cli,env}){
 const {agents,request,plan,draw}=await import('./terra-plan.mjs')
 const strokes=[],revision=[]
 const log=(...args)=>console.log(new Date().toISOString(),...args)
 const pages=[a,b]
 await a.getByText('Agents · 1',{exact:true}).filter({visible:true}).first().click()
 await choose(a,'Board access for agent:main:main','Full access')
 await a.getByText('Done',{exact:true}).filter({visible:true}).first().click()
 await a.getByText('Board + chat',{exact:true}).click()
 await a.getByText('Back to chat',{exact:true}).waitFor()
 const board=a.locator('.oc-board:visible').first()
 await a.mouse.move(1,1)
 await b.mouse.move(1,1)
 let frame=0
 async function capture(){
   await board.screenshot({path:'proof/boat-'+frame+++'.png'})
 }
 await capture()
 const groups=[[],[]]
 const gates=[Promise.withResolvers(),Promise.withResolvers(),Promise.withResolvers(),Promise.withResolvers()]
 const seen=[0,0,0,0]
 const ids=new Set()
 await Promise.all(agents.map(async(id,i)=>{
   const marker=randomUUID()
   let round=0
   plans.set(marker,async body=>{
     assert.ok(body.tools.some(t=>t.function?.name==='whiteboard_draw'))
     if(round){
       const result=JSON.stringify(body.messages.filter(m=>m.role==='tool').at(-1))
       const shapes=new Set(result.match(/shape:[a-zA-Z0-9_-]+/g))
       assert.equal(shapes.size,groups[i][round-1].length)
       for(const shape of shapes){assert.ok(!ids.has(shape));ids.add(shape)}
       log('ack',id,round,shapes.size)
     }
     const n=round++
     if(++seen[n]===agents.length){if(n)await capture();gates[n].resolve()}
     await gates[n].promise
     if(n===3)return null
     if(n===0){
       strokes[i]=await draw(id)
       groups[i]=[strokes[i].slice(0,1),strokes[i].slice(1)]
     }
     if(n===2){
       revision[i]=await draw(id,strokes)
       groups[i].push(revision[i])
     }
     log('dispatch',id,n+1)
     return {actions:groups[i][n]}
   })
   const params={sessionKey:'agent:'+id+':main',message:request+' '+marker,idempotencyKey:randomUUID()}
   const proc=spawn(process.execPath,[cli,'gateway','call','chat.send','--params',JSON.stringify(params)],{env,windowsHide:true,stdio:'ignore'})
   assert.equal(await new Promise(resolve=>proc.once('exit',resolve)),0)
 }))
 await gates[3].promise
 writeFileSync('proof/terra-live.json',JSON.stringify({request,plan,agents,strokes,revision}))
 const count=strokes.flat().length+revision.flat().length
 for(const page of pages)await page.locator('.tl-shape[data-shape-type=draw]').nth(count-1).waitFor({state:'attached',timeout:45000})

 for(const page of pages){
   const drawn=await page.locator('.oc-board:visible .tl-shape[data-shape-type=draw]').evaluateAll(nodes=>nodes.map(el=>el.dataset.shapeId))
   assert.deepEqual(new Set(drawn),ids)
 }
 await capture()
 await board.screenshot({path:'proof/terra-live.png'})
 log('Two clients verified identical stroke IDs',count)
}
