import {ask} from './terra-ask.mjs'
import assert from 'node:assert/strict'
export async function run({a,b,plans}){
 const board=a.locator('.oc-board:visible').first()
 const live=process.env.TERRA_TEN==='1'
 const reviewed=Promise.withResolvers()
 const brief='Draw the mountain range with native subagents'
 const rolesList=Array.from({length:10},(_,i)=>'slot-'+i+'!')
 let index=0
 const ids=new Set()
 const done=rolesList.map(()=>Promise.withResolvers())
 plans.set(brief,async body=>{
   const receipt=body.messages.filter(m=>m.role==='tool').at(-1)
   if(index>rolesList.length){
     const result=JSON.stringify(receipt?.content)
     if(result&&[...ids].every(id=>result.includes(id)))reviewed.resolve()
     else reviewed.reject(Error('Incomplete coordinator inspection'))
     return
   }
   if(receipt && !JSON.stringify(receipt.content).includes('accepted')){
     reviewed.reject(Error('Spawn failed'))
     return
   }
   if(index<rolesList.length){
     const x=200+index*50
     return {task:'Draw peak-'+rolesList[index++]+' with whiteboard_draw. Draw one mountain ridge from ('+x+',410) to ('+(x+50)+',410), summit around y=320, with a second stroke for snow. Use blue or violet.',mode:'run'}
   }
   index++
   await Promise.all(done.map(d=>d.promise))
   return {actions:[{op:'inspect'}]}
 })
 rolesList.forEach((role,i)=>{
   let calls
   plans.set('peak-'+role,async body=>{
     if(!calls){
       const x=200+i*50
       calls=[{op:'draw',points:[{x,y:410},{x:x+25,y:310+i*5},{x:x+50,y:410}]}]
       if(live){
         try{
           const task=body.messages.find(m=>m.role==='user'&&JSON.stringify(m.content).includes('peak-'+role))
           const reply=await ask(role,JSON.stringify(task.content)+' Return only {"actions":[{"op":"draw","color":"blue","points":[{"x":200,"y":410},...]}]}. Two freehand strokes with absolute integer coordinates. No offsets or other operations.')
           assert.equal(reply.actions.length,2)
           assert.ok(reply.actions.every(a=>a.op==='draw'&&a.points.length>=2))
           calls=reply.actions
         }catch(error){done[i].reject(error);return null}
       }
       return {actions:calls}
     }
     const result=JSON.stringify(body.messages.filter(m=>m.role==='tool').at(-1))
     console.log('child result',role,result?.slice(-250))
     const shapes=new Set(result.match(/shape:[a-zA-Z0-9_-]+/g))
     if(shapes.size!==calls.length){done[i].reject(Error('Missing stroke for '+role));return null}
     for(const id of shapes){assert.ok(!ids.has(id));ids.add(id)}
     console.log(new Date().toISOString(),role,'confirmed',shapes.size)
     done[i].resolve()
     return null
   })
 })
 const input=a.locator('textarea:visible,[contenteditable=true]:visible').last()
 await input.fill(brief)
 await input.press('Enter')
 await Promise.all([reviewed.promise,...done.map(d=>d.promise)])
 console.log('Parent inspection confirmed',ids.size)
 for(const page of [a,b]){
   const shapes=page.locator('.oc-board:visible .tl-shape[data-shape-type=draw]')
   await shapes.nth(ids.size-1).waitFor({state:'attached'})
   assert.deepEqual(new Set(await shapes.evaluateAll(ns=>ns.map(n=>n.dataset.shapeId))),ids)
 }
 await board.screenshot({path:'proof/native-team.png'})
 console.log('Both clients verified',ids.size,'matching IDs')
}
