import {choose} from './picker-fixture.mjs'
import {model} from './fixture.mjs'
await new Promise(resolve=>model.listen(31729,'127.0.0.1',resolve))
import {spawn} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {join} from 'node:path'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
const dir=mkdtempSync(join(tmpdir(),'oc-tldraw-'))
mkdirSync('proof',{recursive:true})
const port=31728
const token=randomBytes(32).toString('hex')
const cfg=join(dir,'openclaw.json')
writeFileSync(cfg,JSON.stringify({tools:{alsoAllow:['whiteboard_draw']},models:{providers:{example:{baseUrl:'http://127.0.0.1:31729/v1',api:'openai-completions',apiKey:'synthetic',models:[{id:'example',name:'example'}]}}},agents:{list:[{id:'main',default:true},{id:'scout'}],defaults:{model:{primary:'example/example'}}},gateway:{mode:'local',auth:{mode:'token'},controlUi:{allowedOrigins:['http://127.0.0.1:'+port]}},plugins:{allow:['tldraw'],load:{paths:[join(process.cwd(),'release')]},entries:{tldraw:{enabled:true}}}}))
const env={...process.env,OPENCLAW_HOME:dir,OPENCLAW_STATE_DIR:dir,OPENCLAW_CONFIG_PATH:cfg,OPENCLAW_GATEWAY_TOKEN:token,OPENCLAW_GATEWAY_PORT:String(port),OPENCLAW_SKIP_CHANNELS:'1',OPENCLAW_SKIP_CRON:'1',OPENCLAW_DISABLE_BONJOUR:'1'}
const cli=process.env.TLDRAW_TEST_CLI||join(env.APPDATA,'npm/node_modules/openclaw/openclaw.mjs')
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
 await choose(a,'Filter by agent','scout')
 await a.locator('.oc-invite label').filter({hasText:'scout'}).first().click()
 await a.getByText('Agents · 2').filter({visible:true}).first().waitFor()
 await a.waitForTimeout(500)
 await a.getByText('Done',{exact:true}).filter({visible:true}).first().click()
 await a.locator('.tl-canvas:visible').first().click({position:{x:80,y:110}})
 await a.keyboard.press('Control+a')
 await a.getByText(/^To chat ·/).filter({visible:true}).first().click()
 await a.waitForTimeout(700)
 await a.screenshot({path:'proof/draft.png'})
 async function invoke(id,x,y){
 const response=await fetch(origin+"/tools/invoke",{method:"POST",headers:{authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({tool:"whiteboard_draw",sessionKey:"agent:"+id+":main",args:{text:id==="main"?"Map the workflow":"Review the design",x,y}})})
 const outcome=await response.json()
 console.log(id,response.status,outcome.ok,outcome.error?.message?.slice(0,160))
 }
 await Promise.all([invoke("main",440,110),invoke("scout",440,365)])
 await a.waitForTimeout(450)
 await a.screenshot({path:"proof/swarm.png"})
 await b.locator(".tl-shape[data-shape-type=note]").nth(1).waitFor({state:"attached",timeout:4000})
}finally{await browser?.close();child.kill();model.close()}
