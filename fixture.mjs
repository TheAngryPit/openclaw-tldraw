export const annotation=Promise.withResolvers()
export let plan={text:'Live agent note',x:445,y:380}
export function setPlan(value){plan=value}
import {createServer} from 'node:http'
const requested=new Set()
export const completed=new Set()
export const plans=new Map()
export const autoPrompt='Let’s brainstorm our product launch. Map out Research, Build and Launch with their dependencies, so my team can move things around together right here.'
export const showPrompt='Show the live whiteboard for this conversation here in chat. Do not edit it.'
export const model=createServer(async(req,res)=>{
 let raw=''
 for await(const part of req)raw+=part
 const body=JSON.parse(raw||'{}')
 if(process.argv.includes('--annotation')||process.argv.includes('--prototype')){
   const parts=body.messages.filter(m=>m.role==='user').flatMap(m=>m.content)
   annotation.resolve(parts.find(p=>p.type==='image_url')?.image_url.url)
 }
 const messages=body.messages.filter(m=>m.role==='user').map(m=>JSON.stringify(m.content))
 const show=process.argv.includes('--show-board')
 let selection
 if(show&&!body.messages.some(m=>m.role==='tool')){
   const tools=body.tools.map(t=>t.function).filter(t=>t.name.startsWith('whiteboard_'))
   if(!messages.some(m=>m.includes(showPrompt)))throw Error('Missing test prompt')
   const {ask}=await import('./terra-ask.mjs')
   selection=process.argv.includes('--inline-card')?{name:'whiteboard_show',arguments:{}}:await ask('board','Choose a single tool for this request. Return {"name":"...", "arguments":{}}. Request: '+showPrompt+' Tools: '+JSON.stringify(tools))
   if(selection.name!=='whiteboard_show'||!tools.some(t=>t.name===selection.name))throw Error('Unexpected tool selection')
   console.log('Selected',selection.name)
 }
 if(process.argv.includes('--auto-board')){
   const sent=body.messages.some(m=>m.role==='tool')
   let calls=[]
   if(!sent){
     const {ask}=await import('./terra-ask.mjs')
     const offered=body.tools.map(t=>t.function)
     console.log('Offered',offered.map(t=>t.name),'skill listed',body.messages.some(m=>String(m.content).includes('editable inline canvas')))
     if(!messages.some(m=>m.includes(autoPrompt)))throw Error('Missing brainstorm request')
     const catalog=offered.map(t=>({name:t.name,description:t.description?.slice(0,450)}))
     const choice=await ask('route','Choose zero or more tool names for this user, or an empty list for prose. Return {"names":["..."]}. User: '+autoPrompt+' Available: '+JSON.stringify(catalog))
     console.log('Selected',choice.names)
     const selected=offered.filter(t=>choice.names.includes(t.name))
     const prompt='Choose how best to respond, using zero or more available tools or just prose. Return JSON {"calls":[{"name":"...","arguments":{}}]}. User: '+autoPrompt+' Available: '+JSON.stringify(selected)
     const result=await ask('choice',prompt)
     console.log('Model chose',result.calls.map(c=>c.name))
     calls=result.calls.map((c,index)=>{
       if(!['whiteboard_draw','whiteboard_show'].includes(c.name)||!selected.some(t=>t.name===c.name))throw Error('Different tool chosen: '+c.name)
       return {index,id:'call'+index,type:'function',function:{name:c.name,arguments:JSON.stringify(c.arguments)}}
     })
   }else console.log('Result',body.messages.filter(m=>m.role==='tool').map(m=>String(m.content).slice(0,145)))
   res.writeHead(200,{'content-type':'text/event-stream'})
   for(const [delta,finish_reason] of [[{role:'assistant'},null],[calls.length?{tool_calls:calls}:{content:'Done'},null],[{},calls.length?'tool_calls':'stop']]){
     res.write('data: '+JSON.stringify({id:'auto',model:'example',object:'chat.completion.chunk',choices:[{index:0,delta,finish_reason}]})+'\n\n')
   }
   return res.end('data: [DONE]\n\n')
 }
 const thread=messages.flatMap(m=>m.match(/comment-thread:[a-zA-Z0-9_-]+/g)??[]).at(-1)
 console.log('User messages',messages.length,'mention',messages.some(m=>m.includes('shared whiteboard')),'thread',!!thread)
 if(thread)plans.set(thread,{actions:[{op:'respond',id:thread,text:'Synthetic review received'}]})
 const key=thread??[...plans.keys()].find(k=>body.messages.some(m=>m.role==='user'&&JSON.stringify(m.content).includes(k)))
 if(process.argv.includes('--prototype')&&process.argv.includes('--terra')&&!requested.has(key)){
   const image=await annotation.promise
   if(!image?.startsWith('data:image/png;base64,'))throw Error('Missing PNG')
   const {writeFileSync}=await import('node:fs')
   const {ask}=await import('./terra-ask.mjs')
   const path='proof/prototype-input.png'
   writeFileSync(path,Buffer.from(image.split(',')[1],'base64'))
   const result=await ask('prototype', 'Use ONLY ops frame, geo, navigate, reparent, fit. No inspect, snapshot or other tools. Design an interactive two-screen tldraw prototype from this sketch. Use the exact button label from the image once in the Cart frame, with a different label for the return button. Return {"actions":[...]} using whiteboard_draw. Create two frames named Cart and Confirmed at (400,60) and (850,60) of size 340x440. Place 3-5 geo rectangles per screen in absolute page coordinates with text, including a primary button on each screen linked to the other frame. Give each shape and frame a unique as alias. Use reparent with ids and to frame then navigate with id and to frame. No urls. End with fit. Tool definition: '+JSON.stringify(body.tools.find(t=>t.function.name==='whiteboard_draw')),path)
   if(!result.actions?.every(a=>['frame','geo','reparent','navigate','fit','text'].includes(a.op)&&!a.url))throw Error('Invalid prototype operations: '+result.actions?.map(a=>a.op))
   setPlan(result)
 }
 if(process.argv.includes('--prototype')&&messages.some(m=>m.includes('Revise the selected prototype'))&&!requested.has('revision')){
   requested.add('revision')
   const request=messages.find(m=>m.includes('Revise the selected prototype'))
   const id=request.match(/Selected IDs: (shape:[a-zA-Z0-9_-]+)/)?.[1]
   if(!id||!request.includes('Pay now'))throw Error('Missing selected shape or feedback')
   let update={op:'update',id,text:'Pay now'}
   if(process.argv.includes('--terra')||process.argv.includes('--terra-revision')){
     const {ask}=await import('./terra-ask.mjs')
     update=await ask('revision','Return exactly three JSON keys op, id, text. Set op to update. Rename the selected button to Pay now. Selected ID: '+id)
     if(update.op!=='update'||update.id!==id||update.text!=='Pay now')throw Error('Unexpected edit')
   }
   setPlan({actions:[{op:update.op,id:update.id,text:update.text}]})
   requested.delete(key)
 }
 const handler=plans.get(key)
 const live=typeof handler==="function"
 const batch=live?await handler(body):null
 const done=show?!selection:process.argv.includes('--annotation')?true:live?!batch:requested.has(key)||!body.tools?.some(t=>t.function?.name==='whiteboard_draw')
 if(!done) requested.add(key)
 if(key&&body.messages.some(m=>m.role==='tool'&&JSON.stringify(m.content).includes('Note added.'))) completed.add(key)
 console.log('model',req.url,'tool offered',body.tools?.some(t=>t.function?.name==='whiteboard_draw'),'result',done,done?JSON.stringify(body.messages.filter(m=>m.role==='tool')).slice(-200):'')
 const call={index:0,id:requested.has('revision')?'call_revision':live?'call_'+body.messages.length:'call_abc',type:'function',function:{name:show?selection?.name:batch?.task?'sessions_spawn':'whiteboard_draw',arguments:JSON.stringify(selection?.arguments??batch??plans.get(key)??plan)}}
 res.writeHead(200,{'content-type':'text/event-stream'})
 for(const [delta,finish_reason] of [[{role:'assistant'},null],[done?{content:'Done'}:{tool_calls:[call]},null],[{},done?'stop':'tool_calls']]){
  res.write('data: '+JSON.stringify({id:'chatcmpl-demo',model:'example',created:Math.floor(Date.now()/1000),object:'chat.completion.chunk',choices:[{index:0,delta,finish_reason}]})+'\n\n')
 }
 res.end('data: [DONE]\n\n')
})
