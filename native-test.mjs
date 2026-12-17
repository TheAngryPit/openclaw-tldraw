import {choose} from './picker-fixture.mjs'
import {shape} from './draw-fixture.mjs'
import {model,setPlan} from './fixture.mjs'
await new Promise(resolve=>model.listen(31739,'127.0.0.1',resolve))
import {spawn} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {join} from 'node:path'
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
const dir=mkdtempSync(join(tmpdir(),'oc-tldraw-'))
mkdirSync('proof',{recursive:true})
const port=31738
const token=randomBytes(32).toString('hex')
const cfg=join(dir,'openclaw.json')
writeFileSync(cfg,JSON.stringify({tools:{toolSearch:false,alsoAllow:['whiteboard_draw']},models:{providers:{example:{baseUrl:'http://127.0.0.1:31739/v1',api:'openai-completions',apiKey:'synthetic',models:[{id:'example',name:'example',...((process.argv.includes('--annotation')||process.argv.includes('--prototype'))?{input:['text','image']}:{})}]}}},agents:{defaults:{model:{primary:'example/example'}}},gateway:{mode:'local',auth:{mode:'token'},controlUi:{allowedOrigins:['http://127.0.0.1:'+port]}},plugins:{allow:['tldraw'],load:{paths:[process.env.TLDRAW_LAB_PACKAGE||join(process.cwd(),'release')]},entries:{tldraw:{enabled:true}}}}))
const consumer=process.argv.includes('--consumer')
if(consumer){
  const config=JSON.parse(readFileSync(cfg,'utf8'))
  const review=(await import('./consumer-fixture.mjs')).prepareConsumer(dir,config.plugins.load.paths[0])
  config.plugins.allow.push('design-review')
  config.plugins.load.paths.push(review)
  config.plugins.entries['design-review']={enabled:true}
  config.plugins.entries.tldraw.config={viewerAccess:true}
  writeFileSync(cfg,JSON.stringify(config))
}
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
 const init=spawn(process.execPath,[cli,"gateway","call","sessions.patch","--params",JSON.stringify({key:"agent:main:main",label:"Workshop"})],{env,windowsHide:true})
 init.stderr.on("data",log)
 if(await new Promise(resolve=>init.on('exit',resolve))) throw Error('session creation failed')
 browser=await chromium.launch({channel:'chrome'})
 async function open(){
   const p=await browser.newPage({viewport:{width:1440,height:800}})

   await p.goto(origin+'/?session=agent:main:main#token='+token)
   await p.locator('[aria-label*=Whiteboard]').first().click()
   await p.locator('.oc-board [data-live=true]').waitFor()
   await p.locator('.tl-canvas').first().waitFor()
   return p
 }
 const a=await open(), b=consumer?await browser.newPage({viewport:{width:1440,height:800}}):await open()
 if(process.argv.includes('--mare')){
   const {drive}=await import('./.agents/skills/verify-openclaw-tldraw/mare.mjs')
   await drive(a,b)
 }else if(process.argv.includes('--controls')){
   await a.bringToFront()
   try{
     await a.getByText('Agents · 0',{exact:true}).first().click()
     await a.getByText('Allow notes for 15 minutes',{exact:true}).click()
     await a.getByText('Temporary board access enabled.',{exact:true}).first().waitFor()
     await a.screenshot({path:'proof/host-temporary.png'})
     await a.getByText(/^Stop notes/).first().click()
     await a.getByText('Temporary board access stopped.',{exact:true}).first().waitFor()
     await a.getByLabel('This conversation',{exact:true}).click()
     await choose(a,'Board access for agent:main:main','Review and comment')
     await a.locator('openclaw-agent-select button:visible').first().click()
     await a.screenshot({path:'proof/host-agent.png'})
     await a.keyboard.press('Escape')
     await a.locator('.oc-invite').getByText('Done',{exact:true}).click()
     await a.getByText('Agents · 1',{exact:true}).first().click()
     await a.locator('.oc-invite').getByLabel('This conversation',{exact:true}).click()
     await a.getByText('Agents · 0',{exact:true}).first().waitFor()
     await a.locator('.oc-invite').getByText('Done',{exact:true}).click()
     await a.getByRole('button',{name:'Library',exact:true}).first().click()
     await choose(a,'Template','Decision flow')
     await a.getByLabel('Title',{exact:true}).fill('Decision map')
     await a.screenshot({path:'proof/host-library.png'})
     await a.getByRole('button',{name:'Create board',exact:true}).first().click()
     await a.getByText('Decision',{exact:true}).first().waitFor({state:'attached'})
     console.log('Native permissions, revocation and library passed')
   }catch(error){
     await a.screenshot({path:'proof/host-error.png'})
     throw error
   }
 }else if(consumer){
   try{
     let duplicate=false
     b.on('console',m=>{if(/multiple (?:instances|copies).*tldraw|tldraw.*multiple (?:instances|copies)/i.test(m.text()))duplicate=true})
     await b.goto(origin+'/?session=agent:main:main#token='+token)
     await b.locator('[aria-label*="Design review" i]').first().click()
     await b.getByText('Shared design preview').waitFor()
     await b.getByText('View only',{exact:true}).waitFor()
     await a.bringToFront()
     await shape(a,'r',75,110,220,90,'First draft')
     await b.bringToFront()
     await b.locator('.tl-shape').filter({hasText:'First draft'}).first().waitFor()
     if(await b.locator('.oc-tools').count())throw Error('Viewer has controls')
     await a.bringToFront()
     await a.getByRole('button',{name:'Library',exact:true}).click()
     await a.getByRole('button',{name:'Review card'}).click()
     await a.getByRole('button',{name:'Approve design'}).click()
     await b.bringToFront()
     await b.locator('.tl-shape span').filter({hasText:'Design approved'}).first().waitFor()
     if(await b.getByRole('button',{name:'Reopen review'}).count())throw Error('Viewer has edit controls')
     if(duplicate)throw Error('Multiple tldraw runtimes in Control UI')
     console.log('Design review received a live shape and approval in view-only mode')
   }finally{await b.screenshot({path:'proof/consumer.png'})}
 }else{
 console.log('Both boards live')

 if(process.argv.includes('--workflow')){
   await a.bringToFront()
   const input=a.locator('textarea:visible,[contenteditable=true]:visible').last()
   await input.fill('Which step should we start with?')
   await a.getByRole('button',{name:'Library',exact:true}).first().click()
   await a.getByLabel('Title',{exact:true}).fill('Decision map')
   await choose(a,'Template','Decision flow')
   await a.getByRole('button',{name:'Create board',exact:true}).first().click()
   await a.getByText('Decision',{exact:true}).first().waitFor({state:'attached'})
   await a.getByRole('button',{name:'Fit board'}).first().click()
   await a.locator('.tl-canvas').first().click({position:{x:70,y:110}})
   await a.keyboard.press('Control+a')
   const attach=a.getByText('Workflow to chat',{exact:true})
   await attach.click()
   try{
     await a.getByText(/Workflow from whiteboard/i).first().waitFor({timeout:8000})
     await a.screenshot({path:'proof/native-proposal.png'})
     await a.getByRole('button',{name:/Dismiss/i}).first().click({timeout:5000})
     const draft=()=>input.evaluate(el=>el.value??el.innerText)
     if((await draft()).trim()!=='Which step should we start with?')throw Error('Dismiss changed draft')
     await attach.click()
     await a.getByRole('button',{name:/^Use\b/i}).first().click({timeout:5000})
     await a.waitForFunction(()=>[...document.querySelectorAll('textarea,[contenteditable=true]')].some(el=>(el.value??el.innerText).includes('after 1')))
     console.log('Accepted draft',await draft())
     await a.screenshot({path:'proof/native-accepted.png'})
   }finally{await a.screenshot({path:'proof/native-workflow.png'})}
 }else if(process.argv.includes('--prototype')){
   await (await import('./prototype-test.mjs')).run(a,b,shape)
 }else if(process.argv.includes('--annotation')){
   await (await import('./annotation-test.mjs')).run(a,b)
 }else{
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
 if(process.argv.includes('--library')){
   const button=(p,name)=>p.getByRole('button',{name,exact:true}).filter({visible:true}).first()
   const library=async p=>{
     await button(p,'Library').click()
     await p.getByLabel('Title',{exact:true}).waitFor()
   }
   const name=async title=>a.getByLabel('Title',{exact:true}).fill(title)
   await library(a)
   await name('Initial sketch')
   await button(a,'Save version').click()
   await button(a,'Restore copy').waitFor()
   await a.screenshot({path:'proof/library.png'})
   await b.bringToFront()
   await shape(b,'r',50,242,135,76,'Later edit')
   await a.getByText('Later edit',{exact:true}).first().waitFor({state:'attached'})
   await a.bringToFront()
   await button(a,'Restore copy').click()
   await a.getByText('Restored · Initial sketch',{exact:true}).first().waitFor()
   await a.getByText('Prototype',{exact:true}).first().waitFor({state:'attached'})
   if(await a.getByText('Later edit',{exact:true}).count())throw Error('Restored board changed')
   await b.getByText('Later edit',{exact:true}).first().waitFor()
   console.log('Restored independent version during simultaneous edit')
   await library(a)
   await name('Decision map')
   await choose(a,'Template','Decision flow')
   await button(a,'Create board').click()
   await a.getByText('Decision',{exact:true}).first().waitFor({state:'attached'})
   await button(a,'Fit board').click()
   await a.screenshot({path:'proof/library-flow.png'})
   await library(b)
   await button(b,'Decision map').click()
   await b.getByText('Decision',{exact:true}).first().waitFor({state:'attached'})
   await library(a)
   await name('Second map')
   await button(a,'Duplicate current').click()
   await a.getByText('Second map',{exact:true}).first().waitFor()
   await a.getByText('Decision',{exact:true}).first().waitFor({state:'attached'})
   await library(a)
   await button(a,'Main').click()
   await a.getByText('Later edit',{exact:true}).first().waitFor()
   console.log('New template synchronized, duplicated, original preserved')
   await b.bringToFront()
   await button(b,'Board + chat').click()
   await button(b,'Back to chat').waitFor()
   await b.locator('.oc-board:visible').getByText('Decision map',{exact:true}).first().waitFor()
   await b.locator('.oc-board:visible').getByText('Decision',{exact:true}).first().waitFor({state:'attached'})
   await button(b,'Fit board').click()
   await b.screenshot({path:'proof/library-chat.png'})
   console.log('Selected board preserved beside chat')
   if(process.argv.includes('--settings')){
     const {settingsThemes}=await import('./.agents/skills/verify-openclaw-tldraw/settings.mjs')
     await settingsThemes(b)
   }
   if(process.argv.includes('--themes')){
     const darkAccents=new Set()
     for(const [theme,mode,width] of [['dark','dark',1440],['custom','dark',1440],['beacon-light','light',820],['dark','dark',390]]){
       await b.setViewportSize({width:Number(width),height:844})
       await b.evaluate(({theme,mode})=>{
         const root=document.documentElement
         if(theme==='custom'){
           root.style.setProperty('--accent','#4adeb3')
           root.style.setProperty('--accent-foreground','#102821')
           root.style.setProperty('--bg-content','#102821')
         }else{
           for(const prop of ['--accent','--accent-foreground','--bg-content'])root.style.removeProperty(prop)
         }
         root.dataset.theme=String(theme)
         root.dataset.themeMode=String(mode)
         root.dataset.themeResolved=String(mode)
       },{theme,mode})
       await b.waitForTimeout(500)
       await button(b,'Fit board').click({timeout:4000})
       await b.waitForTimeout(400)
       const label=theme==='custom'?'custom':width
       await b.screenshot({path:'proof/theme-'+label+'.png'})
       const board=b.locator('.oc-board:visible').first()
       const accent=await board.locator('.tl-container').first().evaluate(el=>{
         const css=getComputedStyle(el)
         const value=(key)=>css.getPropertyValue(key).trim()
         const expected=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
         for(const token of ['selected','focus','selection-stroke','primary']){
           if(!expected||value('--tl-color-'+token)!==expected)throw Error('Host accent mismatch: '+token)
         }
         return expected
       })
       if(mode==='dark')darkAccents.add(accent)
       if(theme==='custom'&&darkAccents.size!==2)throw Error('Palette change missed')
       console.log(theme,accent)
       console.log(width,await board.evaluate(el=>[el.clientWidth,el.scrollWidth,getComputedStyle(el).backgroundColor,el.querySelector('.tl-container')?.className]))
       await board.locator('.tl-theme__'+mode).first().waitFor({timeout:4000})
       if(await board.evaluate(el=>el.clientWidth<300||el.scrollWidth>el.clientWidth+1))throw Error('Horizontal overflow')
       await library(b)
       await b.waitForTimeout(450)
       await b.screenshot({path:'proof/modal-'+label+'.png'})
       await b.keyboard.press('Escape')
       await b.getByLabel('Title',{exact:true}).waitFor({state:'hidden',timeout:3000})
       if(width===390){
         await board.getByRole('button',{name:/^Agents/}).click()
         await board.getByText('After closing the board').waitFor()
         await b.screenshot({path:'proof/agents-mobile.png'})
       }
     }
   }
 }else{
 if(!process.argv.includes('--background')){
 await a.getByText('Board + chat',{exact:true}).click()
 await a.waitForTimeout(2600)
 await a.screenshot({path:'proof/center.png'})
 await a.getByText('Back to chat',{exact:true}).waitFor()
 await a.getByText('Prototype',{exact:true}).filter({visible:true}).first().waitFor()
 }
 await a.getByText('Agents · 0').filter({visible:true}).first().click()
 await a.getByText('Allow notes for 15 minutes').click()
 await a.getByText(/^Stop notes/).waitFor()
 await a.screenshot({path:'proof/background.png'})
 await a.getByText(/^Stop notes/).click()
 await a.getByText('Allow notes for 15 minutes').waitFor()
 if(process.argv.includes('--background')){
   await b.close()
   const worker=process.argv.includes('--worker')
   await a.getByText(worker?'Allow browser editing for 15 minutes':'Allow diagrams for 15 minutes').click()
   await a.getByText(worker?/^Stop browser editing/:/^Stop diagrams/).waitFor()
   await a.getByText('Done',{exact:true}).filter({visible:true}).first().click()
   const close=a.locator('[aria-label*="Close" i],[title*="Close" i]').filter({visible:true})
   const button=close.and(a.locator('[aria-label*="Whiteboard" i],[title*="Whiteboard" i]'))
   if(await button.count())await button.first().click()
   else await a.mouse.click(1078,22)
   await a.locator('.tl-canvas').first().waitFor({state:'detached'})
   if(await a.locator('.tl-canvas').count())throw Error('Local editor still mounted')
   if(worker){
     const invoke=async actions=>{
       const response=await fetch(origin+'/tools/invoke',{method:'POST',headers:{authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({tool:'whiteboard_draw',sessionKey:'agent:main:main',args:{actions}})})
       const data=await response.json()
       if(!data.ok)throw Error(data.error?.message||'Worker invocation failed')
       return JSON.parse(data.result.content[0].text)
     }
     const [before]=await invoke([{op:'inspect'}])
     const idea=before.shapes.find(s=>s.text==='Idea')
     if(!idea)throw Error('Missing original shape')
     await invoke([{op:'update',id:idea.id,text:'Revised idea',color:'blue'}])
     const [after]=await invoke([{op:'inspect'}])
     if(!after.shapes.some(s=>s.id===idea.id&&s.text==='Revised idea'))throw Error('Edit missing')
     console.log('Existing shape edited and read back with local panels closed')
   }
   setPlan({actions:[{op:'geo',x:440,y:110,text:'Draft',color:'blue',as:'a'},
     {op:'geo',x:440,y:365,text:'Publish',color:'green',geo:'ellipse',as:'b'},
     {op:'arrow',from:'a',to:'b',text:'Ready'}]})
   const result=new Promise(resolve=>model.on('request',req=>{
     let data=''
     req.on('data',part=>data+=part)
     req.on('end',()=>{
       const message=JSON.parse(data).messages?.find(m=>m.role==='tool')
       if(message)resolve(message.content)
     })
   }))
   const child=spawn(process.execPath,[cli,'gateway','call','chat.send','--params',JSON.stringify({sessionKey:'agent:main:main',message:'Draw the publishing flow',idempotencyKey:randomBytes(12).toString('hex')})],{env,windowsHide:true})
   if(await new Promise(resolve=>child.on('exit',resolve)))throw Error('chat send failed')
   if(!String(await result).includes('arrow'))throw Error('Agent did not create an arrow')
   if(await a.locator('.tl-canvas').count())throw Error('Local editor reappeared')
   await a.locator('[aria-label*=Whiteboard]').first().click()
   if(worker)await a.getByText('Revised idea',{exact:true}).first().waitFor()
   await a.getByText('Publish',{exact:true}).first().waitFor()
   await a.getByRole('button',{name:'Fit board',exact:true}).click()
   await a.locator('.tl-shape[data-shape-type=arrow]').nth(1).waitFor({state:'attached'})
   await a.locator('.tl-shape[data-shape-type=arrow]').filter({hasText:'Ready'}).first().waitFor({state:'attached'})
   for(const text of ['Draft','Publish','Ready']){
     await a.locator('.tl-shape').getByText(text,{exact:true}).first().evaluate(element=>{
       const bounds=element.getBoundingClientRect()
       const canvas=document.querySelector('.tl-canvas').getBoundingClientRect()
       if(!bounds.width||bounds.left<canvas.left||bounds.right>canvas.right||bounds.top<canvas.top||bounds.bottom>canvas.bottom)
         throw Error('Diagram outside canvas')
     })
   }
   await a.screenshot({path:worker?'proof/browser-edit.png':'proof/closed-board.png'})
   console.log('Background diagram rendered after reopening')
 }else{
 await a.getByLabel('This conversation',{exact:true}).filter({visible:true}).first().click()
 await a.waitForTimeout(800)
 await a.screenshot({path:'proof/invite.png'})
 await a.getByText('Done',{exact:true}).filter({visible:true}).first().click()
 await a.locator('.tl-canvas:visible').first().click({position:{x:80,y:110}})
 await a.keyboard.press('Control+a')
 await a.getByText(/^To chat ·/).filter({visible:true}).first().click()
 await a.waitForTimeout(700)
 await a.screenshot({path:'proof/draft.png'})
 const response=await fetch(origin+"/tools/invoke",{method:"POST",headers:{authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({tool:"whiteboard_draw",sessionKey:"agent:main:main",args:{text:"Gateway test",x:450,y:200}})})
 const outcome=await response.json()
 console.log('context', (await a.locator('body').innerText()).includes('Board selection'))
 console.log("agent",response.status,outcome.ok,outcome.error?.message?.slice(0,160))
 await a.waitForTimeout(600)
 await a.screenshot({path:"proof/tool.png"})
 const run=spawn(process.execPath,[cli,"gateway","call","chat.send","--params",JSON.stringify({sessionKey:"agent:main:main",message:"Add a live note with whiteboard_draw",idempotencyKey:randomBytes(12).toString("hex")})],{env,windowsHide:true})
 run.stderr.on("data",s=>console.log(String(s).replaceAll(token,"***").slice(0,120)))
 console.log("send",await new Promise(resolve=>run.on("exit",resolve)))
 await a.locator(".tl-shape[data-shape-type=note]:visible").nth(1).waitFor({timeout:45000})
 await a.screenshot({path:"proof/actual.png"})
 await a.getByText("Conversation",{exact:true}).filter({visible:true}).first().waitFor()
 await a.getByText('Back to chat',{exact:true}).click()
 await a.getByText('Workshop',{exact:true}).first().waitFor()
 console.log('Board workspace and return passed')
 }
 }
 }
 }
}finally{await browser?.close();child.kill();model.close()}
