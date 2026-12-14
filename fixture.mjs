export let plan={text:'Live agent note',x:445,y:380}
export function setPlan(value){plan=value}
import {createServer} from 'node:http'
let requested=false
export const model=createServer(async(req,res)=>{
 let raw=''
 for await(const part of req)raw+=part
 const body=JSON.parse(raw||'{}')
 const done=requested||!body.tools?.some(t=>t.function?.name==='whiteboard_draw')
 if(!done) requested=true
 console.log('model',req.url,'tool offered',body.tools?.some(t=>t.function?.name==='whiteboard_draw'),'result',done,done?JSON.stringify(body.messages.filter(m=>m.role==='tool')).slice(-200):'')
 const call={index:0,id:'call_abc',type:'function',function:{name:'whiteboard_draw',arguments:JSON.stringify(plan)}}
 res.writeHead(200,{'content-type':'text/event-stream'})
 for(const [delta,finish_reason] of [[{role:'assistant'},null],[done?{content:'Done'}:{tool_calls:[call]},null],[{},done?'stop':'tool_calls']]){
  res.write('data: '+JSON.stringify({id:'chatcmpl-demo',model:'example',created:Math.floor(Date.now()/1000),object:'chat.completion.chunk',choices:[{index:0,delta,finish_reason}]})+'\n\n')
 }
 res.end('data: [DONE]\n\n')
})
