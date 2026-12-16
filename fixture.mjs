export const annotation=Promise.withResolvers()
export let plan={text:'Live agent note',x:445,y:380}
export function setPlan(value){plan=value}
import {createServer} from 'node:http'
const requested=new Set()
export const completed=new Set()
export const plans=new Map()
export const showPrompt='Show the live whiteboard for this conversation here in chat. Do not edit it.'
export const model=createServer(async(req,res)=>{
 let raw=''
 for await(const part of req)raw+=part
 const body=JSON.parse(raw||'{}')
 if(process.argv.includes('--annotation')){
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
   selection=await ask('board','Choose a single tool for this request. Return {"name":"...", "arguments":{}}. Request: '+showPrompt+' Tools: '+JSON.stringify(tools))
   if(selection.name!=='whiteboard_show'||!tools.some(t=>t.name===selection.name))throw Error('Unexpected tool selection')
   console.log('Selected',selection.name)
 }
 const thread=messages.flatMap(m=>m.match(/comment-thread:[a-zA-Z0-9_-]+/g)??[]).at(-1)
 console.log('User messages',messages.length,'mention',messages.some(m=>m.includes('shared whiteboard')),'thread',!!thread)
 if(thread)plans.set(thread,{actions:[{op:'respond',id:thread,text:'Synthetic review received'}]})
 const key=thread??[...plans.keys()].find(k=>body.messages.some(m=>m.role==='user'&&JSON.stringify(m.content).includes(k)))
 const handler=plans.get(key)
 const live=typeof handler==="function"
 const batch=live?await handler(body):null
 const done=show?!selection:process.argv.includes('--annotation')?true:live?!batch:requested.has(key)||!body.tools?.some(t=>t.function?.name==='whiteboard_draw')
 if(!done) requested.add(key)
 if(key&&body.messages.some(m=>m.role==='tool'&&JSON.stringify(m.content).includes('Note added.'))) completed.add(key)
 console.log('model',req.url,'tool offered',body.tools?.some(t=>t.function?.name==='whiteboard_draw'),'result',done,done?JSON.stringify(body.messages.filter(m=>m.role==='tool')).slice(-200):'')
 const call={index:0,id:live?'call_'+body.messages.length:'call_abc',type:'function',function:{name:show?selection?.name:batch?.task?'sessions_spawn':'whiteboard_draw',arguments:JSON.stringify(selection?.arguments??batch??plans.get(key)??plan)}}
 res.writeHead(200,{'content-type':'text/event-stream'})
 for(const [delta,finish_reason] of [[{role:'assistant'},null],[done?{content:'Done'}:{tool_calls:[call]},null],[{},done?'stop':'tool_calls']]){
  res.write('data: '+JSON.stringify({id:'chatcmpl-demo',model:'example',created:Math.floor(Date.now()/1000),object:'chat.completion.chunk',choices:[{index:0,delta,finish_reason}]})+'\n\n')
 }
 res.end('data: [DONE]\n\n')
})
