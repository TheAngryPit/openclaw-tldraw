import {model,setPlan} from './fixture.mjs'
await new Promise(resolve=>model.listen(31849,'127.0.0.1',resolve))
import {spawn} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {join} from 'node:path'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
const dir=mkdtempSync(join(tmpdir(),'oc-tldraw-'))
mkdirSync('proof',{recursive:true})
const port=31848
const token=randomBytes(32).toString('hex')
const cfg=join(dir,'openclaw.json')
writeFileSync(cfg,JSON.stringify({tools:{toolSearch:false,alsoAllow:['whiteboard_draw']},models:{providers:{example:{baseUrl:'http://127.0.0.1:31849/v1',api:'openai-completions',apiKey:'synthetic',models:[{id:'example',name:'example'}]}}},agents:{list:[{id:'main',default:true},{id:'scout'}],defaults:{model:{primary:'example/example'}}},gateway:{mode:'local',auth:{mode:'token'},controlUi:{allowedOrigins:['http://127.0.0.1:'+port]}},plugins:{allow:['tldraw'],load:{paths:[join(process.cwd(),'release')]},entries:{tldraw:{enabled:true}}}}))
const env={...process.env,OPENCLAW_HOME:dir,OPENCLAW_STATE_DIR:dir,OPENCLAW_CONFIG_PATH:cfg,OPENCLAW_GATEWAY_TOKEN:token,OPENCLAW_GATEWAY_PORT:String(port),OPENCLAW_SKIP_CHANNELS:'1',OPENCLAW_SKIP_CRON:'1',OPENCLAW_DISABLE_BONJOUR:'1'}
const cli=join(env.APPDATA,'npm/node_modules/openclaw/openclaw.mjs')
const child=spawn(process.execPath,[cli,'gateway','run','--port',String(port),'--bind','loopback'],{env,windowsHide:true})
const log=()=>{}
child.stdout.on('data',log);child.stderr.on('data',log)
const origin='http://127.0.0.1:'+port
let browser
try {
 while(child.exitCode===null && !(await fetch(origin+'/readyz').catch(()=>null))?.ok) await new Promise(r=>setTimeout(r,500))
 if(child.exitCode!==null)throw Error('gateway exited')
 for(const id of ['main','scout']){
 const init=spawn(process.execPath,[cli,"gateway","call","sessions.patch","--params",JSON.stringify({key:"agent:"+id+":main",label:id==="main"?"Workshop":"Research"})],{env,windowsHide:true})
 init.stderr.on("data",log)
 if(await new Promise(resolve=>init.on('exit',resolve))) throw Error('session creation failed')
 }
 browser=await chromium.launch({channel:'chrome'})
 async function open(){
   const p=await browser.newPage({viewport:{width:1440,height:800}})
   await p.goto(origin+'/?session=agent:main:main#token='+token)
   await p.locator('[aria-label*=Whiteboard]').first().click()
   await p.locator('.oc-board [data-live=true]').waitFor()
   await p.locator('.tl-canvas').first().waitFor()
   return p
 }
 const a=await open(), b=await open()
 console.log('Both boards live')
 async function shape(p,key,x,y,w,h,label){
   const box=await p.locator('.tl-canvas').first().boundingBox()
   x+=box.x; y+=box.y
   await p.mouse.click(x,y)
   await p.locator(key==='r'?'[data-testid="tools.rectangle"]':'[data-testid="tools.arrow"]').first().click()
   await p.mouse.move(x,y)
   await p.mouse.down()
   await p.mouse.move(x+w,y+h,{steps:10})
   await p.mouse.up()
   if(label){
     await p.mouse.dblclick(x+w/2,y+h/2)
     await p.locator('[contenteditable=true]:focus').first().waitFor({timeout:3000})
     await p.keyboard.insertText(label)
     await p.keyboard.press('Escape')
   }
   await p.keyboard.press('Escape')
 }
 await shape(a,'r',75,110,260,90,'Idea')
 await a.screenshot({path:'proof/one.png'})
 await b.getByText('Idea',{exact:true}).first().waitFor()
 await shape(b,'r',75,365,260,90,'Prototype')
 await b.screenshot({path:'proof/two.png'})
 await a.getByText('Prototype',{exact:true}).filter({visible:true}).first().waitFor()
 await shape(a,'a',205,210,0,145)
 await a.screenshot({path:'proof/three.png'})
 await b.locator('.tl-shape[data-shape-type=arrow]').first().waitFor()
 await b.mouse.move(1250,560,{steps:8})
 await a.mouse.move(1070,220)
 await a.waitForTimeout(800)
 await a.screenshot({path:'proof/native.png'})
 console.log('Bidirectional sync passed')
 await a.getByText('Board + chat',{exact:true}).click()
 await a.waitForTimeout(2600)
 await a.screenshot({path:'proof/center.png'})
 await a.getByText('Back to chat',{exact:true}).waitFor()
 await a.getByText('Prototype',{exact:true}).filter({visible:true}).first().waitFor()
 await a.getByText('Agents · 0').filter({visible:true}).first().click()
 await a.getByLabel('This conversation',{exact:true}).filter({visible:true}).first().click()
 await a.waitForTimeout(800)
 await a.screenshot({path:'proof/invite.png'})
 console.log('invite options',await a.locator('.oc-invite').innerText())
 await a.getByLabel('Filter by agent').selectOption('scout')
 await a.locator('.oc-invite label').filter({hasText:'scout'}).first().click()
 await a.getByText('Agents · 2').filter({visible:true}).first().waitFor()
 await a.waitForTimeout(500)
 const permissions=a.locator('.oc-invite select[aria-label^="Board access"]:visible')
 const scout=permissions.nth(1)
 await scout.selectOption('review')
 await scout.locator('option[value="review"]:checked').waitFor({state:'attached'})
 await a.locator('.oc-invite:visible').screenshot({path:'proof/review.png'})
 await invoke('scout',[{op:'inspect'}])
 await invoke('scout',[{op:'snapshot'}],true)
 await a.locator('.oc-invite label').filter({hasText:'scout'}).first().click()
 await a.getByText('Agents · 1',{exact:true}).filter({visible:true}).first().waitFor()
 await invoke('scout',[{op:'inspect'}],true)
 await a.locator('.oc-invite label').filter({hasText:'scout'}).first().click()
 await a.getByText('Agents · 2',{exact:true}).filter({visible:true}).first().waitFor()
 for(const i of [0,1]){
   await permissions.nth(i).selectOption('full')
   await permissions.nth(i).locator('option[value="full"]:checked').waitFor({state:'attached'})
 }
 await a.locator('.oc-invite:visible').screenshot({path:'proof/permissions.png'})
 await a.getByText('Done',{exact:true}).filter({visible:true}).first().click()
 async function invoke(id,actions,denied=false){
 const response=await fetch(origin+"/tools/invoke",{method:"POST",headers:{authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({tool:"whiteboard_draw",sessionKey:"agent:"+id+":main",args:{actions}})})
 const outcome=await response.json()
 console.log(id,actions[0].op,response.status,outcome.ok)
 if(denied){
   if(response.status!==403 || outcome.ok!==false || !outcome.error)throw Error('Expected tool refusal')
   console.log('Denied',outcome.error.type)
   return
 }
 if(!outcome.ok)throw Error('tool error')
 return JSON.parse(outcome.result.content[0].text)
 }
 const made=await invoke("main",[{op:"geo",geo:"ellipse",text:"Review",color:"blue",fill:"semi",x:450,y:110,as:"review"},{op:"geo",geo:"diamond",x:440,y:360,w:200,h:140,color:"green",text:"Ship?",as:"ship"},{op:"arrow",from:"review",to:"ship",text:"decision",color:"blue"}])
 const [state]=await invoke("scout",[{op:"inspect"}])
 if(!state.shapes.some(s=>s.links.length===2))throw Error('No bindings')
 await Promise.all([invoke("main",[{op:"move",id:made[0].id,x:25,y:10}]),invoke("scout",[{op:"update",id:made[1].id,text:"Approved",fill:"semi"}])])
 await b.getByText('Approved',{exact:true}).first().waitFor()
 await a.waitForTimeout(500)
 await a.screenshot({path:'proof/full.png'})
 await invoke("scout",[{op:"snapshot"}])
 setPlan({actions:[{op:"geo",text:"Ready to publish",x:410,y:540,w:240,h:70,fill:"semi",color:"violet"}]})
 const run=spawn(process.execPath,[cli,"gateway","call","chat.send","--params",JSON.stringify({sessionKey:"agent:main:main",message:"Add a Ready to publish rectangle with whiteboard_draw.",idempotencyKey:randomBytes(12).toString("hex")})],{env,windowsHide:true})
 if(await new Promise(resolve=>run.on("exit",resolve)))throw Error("chat send failed")
 await b.getByText("Ready to publish",{exact:true}).first().waitFor({state:"attached",timeout:60000})
 await a.waitForTimeout(1000)
 await a.screenshot({path:"proof/agent-chat.png"})
 console.log("Agent tool result replicated")
}finally{await browser?.close();child.kill();model.close()}
